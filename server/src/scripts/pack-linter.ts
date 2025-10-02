#!/usr/bin/env node

import { PackCatalogService } from '../services/pack-catalog';
import { ValidationType, ValidationStatus } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { StreamUtils } from '../utils/stream-utils.js';

interface LinterOptions {
  packPath?: string;
  packId?: string;
  strict?: boolean;
  output?: string;
  format?: 'json' | 'text' | 'junit';
}

interface LinterResult {
  success: boolean;
  packId: string;
  validations: Array<{
    type: ValidationType;
    status: ValidationStatus;
    issues: string[];
    score?: number;
  }>;
  summary: {
    totalValidations: number;
    passed: number;
    warnings: number;
    failed: number;
    averageScore: number;
    criticalErrors: number;
  };
  errors: string[];
}

class PackLinter {
  private packCatalogService: PackCatalogService;

  constructor() {
    this.packCatalogService = new PackCatalogService();
  }

  /**
   * Lint a pack from file or database
   */
  async lintPack(options: LinterOptions): Promise<LinterResult> {
    const errors: string[] = [];
    let packId = options.packId;

    // Load pack from file if path is provided
    if (options.packPath) {
      try {
        const packData = await this.loadPackFromFile(options.packPath);
        packId = packData.packId;
        
        // Create pack in catalog if it doesn't exist
        try {
          await this.packCatalogService.createPack(packData);
        } catch (error) {
          // Pack might already exist, continue with validation
        }
      } catch (error) {
        errors.push(`Failed to load pack from file: ${error}`);
        return this.createErrorResult('unknown', errors);
      }
    }

    if (!packId) {
      errors.push('Pack ID is required');
      return this.createErrorResult('unknown', errors);
    }

    try {
      // Validate the pack
      const validationResults = await this.packCatalogService.validatePack(packId, 'ci-linter');

      // Process results
      const result: LinterResult = {
        success: true,
        packId,
        validations: validationResults.map(v => ({
          type: v.validationType,
          status: v.status,
          issues: v.issues,
          score: v.score
        })),
        summary: {
          totalValidations: validationResults.length,
          passed: validationResults.filter(r => r.status === ValidationStatus.PASSED).length,
          warnings: validationResults.filter(r => r.status === ValidationStatus.WARNING).length,
          failed: validationResults.filter(r => r.status === ValidationStatus.FAILED).length,
          averageScore: validationResults.reduce((sum, r) => sum + (r.score || 0), 0) / validationResults.length,
          criticalErrors: validationResults.filter(r => 
            r.status === ValidationStatus.FAILED && 
            (r.validationType === ValidationType.SECURITY_CHECK || 
             r.validationType === ValidationType.STRUCTURE_VALIDATION)
          ).length
        },
        errors: []
      };

      // Determine overall success
      if (options.strict) {
        result.success = result.summary.failed === 0 && result.summary.warnings === 0;
      } else {
        result.success = result.summary.criticalErrors === 0;
      }

      // Output results
      await this.outputResults(result, options);

      return result;

    } catch (error) {
      errors.push(`Validation failed: ${error}`);
      return this.createErrorResult(packId, errors);
    }
  }

  /**
   * Load pack data from JSON file
   */
  private async loadPackFromFile(filePath: string): Promise<any> {
    const fullPath = path.resolve(filePath);
    
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Pack file not found: ${fullPath}`);
    }

    const content = (await StreamUtils.readFileStream(fullPath)).toString('utf-8');
    const packData = JSON.parse(content);

    // Validate required fields
    if (!packData.packId) {
      throw new Error('Pack file must contain packId field');
    }
    if (!packData.name) {
      throw new Error('Pack file must contain name field');
    }
    if (!packData.questions || !Array.isArray(packData.questions)) {
      throw new Error('Pack file must contain questions array');
    }

    return packData;
  }

  /**
   * Create error result
   */
  private createErrorResult(packId: string, errors: string[]): LinterResult {
    return {
      success: false,
      packId,
      validations: [],
      summary: {
        totalValidations: 0,
        passed: 0,
        warnings: 0,
        failed: 0,
        averageScore: 0,
        criticalErrors: errors.length
      },
      errors
    };
  }

  /**
   * Output results in specified format
   */
  private async outputResults(result: LinterResult, options: LinterOptions): Promise<void> {
    const format = options.format || 'text';
    const outputPath = options.output;

    let output: string;

    switch (format) {
      case 'json':
        output = JSON.stringify(result, null, 2);
        break;
      
      case 'junit':
        output = this.generateJUnitXML(result);
        break;
      
      case 'text':
      default:
        output = this.generateTextOutput(result);
        break;
    }

    if (outputPath) {
      await StreamUtils.writeFileStream(outputPath, Buffer.from(output, 'utf-8'));
      console.log(`Results written to: ${outputPath}`);
    } else {
      console.log(output);
    }
  }

  /**
   * Generate text output
   */
  private generateTextOutput(result: LinterResult): string {
    let output = `\n📦 Pack Linter Results\n`;
    output += `Pack ID: ${result.packId}\n`;
    output += `Status: ${result.success ? '✅ PASSED' : '❌ FAILED'}\n\n`;

    if (result.errors.length > 0) {
      output += `🚨 Errors:\n`;
      result.errors.forEach(error => {
        output += `  - ${error}\n`;
      });
      output += `\n`;
    }

    output += `📊 Summary:\n`;
    output += `  Total Validations: ${result.summary.totalValidations}\n`;
    output += `  Passed: ${result.summary.passed}\n`;
    output += `  Warnings: ${result.summary.warnings}\n`;
    output += `  Failed: ${result.summary.failed}\n`;
    output += `  Critical Errors: ${result.summary.criticalErrors}\n`;
    output += `  Average Score: ${result.summary.averageScore.toFixed(1)}%\n\n`;

    if (result.validations.length > 0) {
      output += `🔍 Validation Details:\n`;
      result.validations.forEach(validation => {
        const statusIcon = validation.status === ValidationStatus.PASSED ? '✅' :
                          validation.status === ValidationStatus.WARNING ? '⚠️' : '❌';
        output += `  ${statusIcon} ${validation.type}: ${validation.status}`;
        if (validation.score !== undefined) {
          output += ` (${validation.score}%)`;
        }
        output += `\n`;

        if (validation.issues.length > 0) {
          validation.issues.forEach(issue => {
            output += `    - ${issue}\n`;
          });
        }
      });
    }

    return output;
  }

  /**
   * Generate JUnit XML output
   */
  private generateJUnitXML(result: LinterResult): string {
    const timestamp = new Date().toISOString();
    const totalTests = result.summary.totalValidations;
    const failures = result.summary.failed;
    const errors = result.summary.criticalErrors;

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<testsuite name="Pack Linter" tests="${totalTests}" failures="${failures}" errors="${errors}" time="0" timestamp="${timestamp}">\n`;

    result.validations.forEach(validation => {
      const testName = `pack-linter.${validation.type.toLowerCase().replace('_', '-')}`;
      const isFailure = validation.status === ValidationStatus.FAILED;
      const isError = validation.status === ValidationStatus.FAILED && 
                     (validation.validationType === ValidationType.SECURITY_CHECK || 
                      validation.validationType === ValidationType.STRUCTURE_VALIDATION);

      xml += `  <testcase name="${testName}" classname="PackLinter">\n`;
      
      if (isFailure || isError) {
        xml += `    <${isError ? 'error' : 'failure'} message="${validation.issues.join('; ')}" type="${validation.status}">\n`;
        xml += `      ${validation.issues.join('\n      ')}\n`;
        xml += `    </${isError ? 'error' : 'failure'}>\n`;
      }
      
      xml += `  </testcase>\n`;
    });

    xml += `</testsuite>\n`;
    return xml;
  }
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const options: LinterOptions = {};

  // Parse command line arguments
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    
    switch (arg) {
      case '--pack-path':
        options.packPath = args[++i];
        break;
      case '--pack-id':
        options.packId = args[++i];
        break;
      case '--strict':
        options.strict = true;
        break;
      case '--output':
        options.output = args[++i];
        break;
      case '--format':
        options.format = args[++i] as 'json' | 'text' | 'junit';
        break;
      case '--help':
        console.log(`
Pack Linter - Validate quiz packs

Usage: npx ts-node pack-linter.ts [options]

Options:
  --pack-path <path>    Path to pack JSON file
  --pack-id <id>        Pack ID to validate from database
  --strict              Fail on warnings (default: only fail on critical errors)
  --output <path>       Output file path
  --format <format>     Output format: json, text, junit (default: text)
  --help                Show this help message

Examples:
  npx ts-node pack-linter.ts --pack-path ./data/sample-pack.json
  npx ts-node pack-linter.ts --pack-id sample-pack-001 --strict
  npx ts-node pack-linter.ts --pack-path ./data/pack.json --format junit --output results.xml
        `);
        process.exit(0);
        break;
    }
  }

  if (!options.packPath && !options.packId) {
    console.error('Error: Either --pack-path or --pack-id is required');
    process.exit(1);
  }

  try {
    const linter = new PackLinter();
    const result = await linter.lintPack(options);
    
    if (!result.success) {
      process.exit(1);
    }
  } catch (error) {
    console.error('Linter error:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

export { PackLinter };
