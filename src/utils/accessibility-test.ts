/**
 * Accessibility testing utilities for the erudit-battle application
 * Provides automated checks and manual testing helpers
 */

export interface A11yTestResult {
  test: string;
  passed: boolean;
  message: string;
  severity: 'error' | 'warning' | 'info';
  element?: HTMLElement;
}

export interface A11yTestSuite {
  name: string;
  tests: A11yTestResult[];
  passed: number;
  failed: number;
  warnings: number;
}

/**
 * Run comprehensive accessibility tests
 */
export function runAccessibilityTests(): A11yTestSuite {
  const tests: A11yTestResult[] = [];
  
  // Test 1: Check for proper heading hierarchy
  tests.push(...testHeadingHierarchy());
  
  // Test 2: Check for proper ARIA labels
  tests.push(...testAriaLabels());
  
  // Test 3: Check for proper focus management
  tests.push(...testFocusManagement());
  
  // Test 4: Check for proper color contrast
  tests.push(...testColorContrast());
  
  // Test 5: Check for proper keyboard navigation
  tests.push(...testKeyboardNavigation());
  
  // Test 6: Check for screen reader support
  tests.push(...testScreenReaderSupport());
  
  // Test 7: Check for proper form labels
  tests.push(...testFormLabels());
  
  // Test 8: Check for proper live regions
  tests.push(...testLiveRegions());
  
  // Test 9: Check for proper semantic HTML
  tests.push(...testSemanticHTML());
  
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed && t.severity === 'error').length;
  const warnings = tests.filter(t => !t.passed && t.severity === 'warning').length;
  
  return {
    name: 'Erudit Battle Accessibility Test Suite',
    tests,
    passed,
    failed,
    warnings
  };
}

/**
 * Test heading hierarchy (h1 -> h2 -> h3, etc.)
 */
function testHeadingHierarchy(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
  
  if (headings.length === 0) {
    results.push({
      test: 'Heading Hierarchy',
      passed: false,
      message: 'No headings found on the page',
      severity: 'error'
    });
    return results;
  }
  
  // Check if there's exactly one h1
  const h1Elements = document.querySelectorAll('h1');
  if (h1Elements.length === 0) {
    results.push({
      test: 'Heading Hierarchy',
      passed: false,
      message: 'No h1 heading found',
      severity: 'error'
    });
  } else if (h1Elements.length > 1) {
    results.push({
      test: 'Heading Hierarchy',
      passed: false,
      message: `Found ${h1Elements.length} h1 headings, should be exactly 1`,
      severity: 'warning'
    });
  } else {
    results.push({
      test: 'Heading Hierarchy',
      passed: true,
      message: 'Found exactly one h1 heading',
      severity: 'info'
    });
  }
  
  // Check heading hierarchy
  let previousLevel = 0;
  let hasSkippedLevel = false;
  
  headings.forEach((heading, index) => {
    const level = parseInt(heading.tagName.charAt(1));
    const element = heading as HTMLElement;
    
    if (index === 0 && level !== 1) {
      results.push({
        test: 'Heading Hierarchy',
        passed: false,
        message: `First heading should be h1, found ${heading.tagName}`,
        severity: 'error',
        element
      });
    }
    
    if (level > previousLevel + 1) {
      hasSkippedLevel = true;
      results.push({
        test: 'Heading Hierarchy',
        passed: false,
        message: `Skipped heading level from h${previousLevel} to h${level}`,
        severity: 'warning',
        element
      });
    }
    
    previousLevel = level;
  });
  
  if (!hasSkippedLevel) {
    results.push({
      test: 'Heading Hierarchy',
      passed: true,
      message: 'Heading hierarchy is properly structured',
      severity: 'info'
    });
  }
  
  return results;
}

/**
 * Test for proper ARIA labels
 */
function testAriaLabels(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check buttons without accessible names
  const buttons = document.querySelectorAll('button');
  buttons.forEach(button => {
    const element = button as HTMLElement;
    const hasAriaLabel = element.hasAttribute('aria-label');
    const hasAriaLabelledBy = element.hasAttribute('aria-labelledby');
    const hasTextContent = (element.textContent?.trim().length ?? 0) > 0;
    const hasTitle = element.hasAttribute('title');
    
    if (!hasAriaLabel && !hasAriaLabelledBy && !hasTextContent && !hasTitle) {
      results.push({
        test: 'ARIA Labels',
        passed: false,
        message: 'Button missing accessible name',
        severity: 'error',
        element
      });
    } else {
      results.push({
        test: 'ARIA Labels',
        passed: true,
        message: 'Button has accessible name',
        severity: 'info',
        element
      });
    }
  });
  
  // Check form inputs without labels
  const inputs = document.querySelectorAll('input, textarea, select');
  inputs.forEach(input => {
    const element = input as HTMLElement;
    const hasLabel = element.hasAttribute('aria-label') || 
                    element.hasAttribute('aria-labelledby') ||
                    element.hasAttribute('title');
    
    if (!hasLabel) {
      // Check if there's an associated label element
      const id = element.getAttribute('id');
      const hasAssociatedLabel = id ? document.querySelector(`label[for="${id}"]`) : false;
      
      if (!hasAssociatedLabel) {
        results.push({
          test: 'ARIA Labels',
          passed: false,
          message: 'Form input missing accessible name',
          severity: 'error',
          element
        });
      }
    }
  });
  
  return results;
}

/**
 * Test focus management
 */
function testFocusManagement(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check for focusable elements
  const focusableElements = document.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  
  if (focusableElements.length === 0) {
    results.push({
      test: 'Focus Management',
      passed: false,
      message: 'No focusable elements found',
      severity: 'error'
    });
    return results;
  }
  
  // Check for proper focus styles
  const style = getComputedStyle(document.documentElement);
  const focusOutline = style.getPropertyValue('outline');
  
  if (focusOutline === 'none' || focusOutline === '') {
    results.push({
      test: 'Focus Management',
      passed: false,
      message: 'No focus outline styles found',
      severity: 'warning'
    });
  } else {
    results.push({
      test: 'Focus Management',
      passed: true,
      message: 'Focus outline styles found',
      severity: 'info'
    });
  }
  
  // Check for skip links
  const skipLinks = document.querySelectorAll('a[href^="#"]');
  const hasSkipLink = Array.from(skipLinks).some(link => 
    link.textContent?.toLowerCase().includes('skip') ||
    link.textContent?.toLowerCase().includes('перейти')
  );
  
  if (!hasSkipLink) {
    results.push({
      test: 'Focus Management',
      passed: false,
      message: 'No skip links found',
      severity: 'warning'
    });
  } else {
    results.push({
      test: 'Focus Management',
      passed: true,
      message: 'Skip links found',
      severity: 'info'
    });
  }
  
  return results;
}

/**
 * Enhanced color contrast testing
 */
function testColorContrast(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check for high contrast mode support
  const hasHighContrastSupport = document.documentElement.style.getPropertyValue('--text-high-contrast') !== '';
  
  if (hasHighContrastSupport) {
    results.push({
      test: 'Color Contrast',
      passed: true,
      message: 'High contrast mode support detected',
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Color Contrast',
      passed: false,
      message: 'High contrast mode support not detected',
      severity: 'warning'
    });
  }
  
  // Check for proper text contrast classes
  const textElements = document.querySelectorAll('p, span, div, h1, h2, h3, h4, h5, h6');
  let hasProperContrast = true;
  
  textElements.forEach(element => {
    const computedStyle = getComputedStyle(element);
    const color = computedStyle.color;
    const backgroundColor = computedStyle.backgroundColor;
    
    // Basic contrast check (simplified)
    if (color === backgroundColor) {
      hasProperContrast = false;
    }
  });
  
  if (hasProperContrast) {
    results.push({
      test: 'Color Contrast',
      passed: true,
      message: 'Text elements appear to have proper contrast',
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Color Contrast',
      passed: false,
      message: 'Some text elements may have insufficient contrast',
      severity: 'warning'
    });
  }
  
  return results;
}

/**
 * Enhanced keyboard navigation testing
 */
function testKeyboardNavigation(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check for proper tab order
  const focusableElements = document.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  
  const tabIndexValues = Array.from(focusableElements).map(el => {
    const tabIndex = el.getAttribute('tabindex');
    return tabIndex ? parseInt(tabIndex) : 0;
  });
  
  const hasProperTabOrder = tabIndexValues.every((value, index) => {
    if (index === 0) return true;
    return value >= tabIndexValues[index - 1];
  });
  
  if (hasProperTabOrder) {
    results.push({
      test: 'Keyboard Navigation',
      passed: true,
      message: 'Tab order appears to be logical',
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Keyboard Navigation',
      passed: false,
      message: 'Tab order may be illogical',
      severity: 'warning'
    });
  }
  
  // Check for skip links
  const skipLinks = document.querySelectorAll('.skip-link, a[href^="#"]');
  const hasSkipLinks = skipLinks.length > 0;
  
  if (hasSkipLinks) {
    results.push({
      test: 'Keyboard Navigation',
      passed: true,
      message: 'Skip links found for keyboard navigation',
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Keyboard Navigation',
      passed: false,
      message: 'No skip links found for keyboard navigation',
      severity: 'warning'
    });
  }
  
  return results;
}

/**
 * Test screen reader support
 */
function testScreenReaderSupport(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check for ARIA live regions
  const liveRegions = document.querySelectorAll('[aria-live]');
  const hasLiveRegions = liveRegions.length > 0;
  
  if (hasLiveRegions) {
    results.push({
      test: 'Screen Reader Support',
      passed: true,
      message: `Found ${liveRegions.length} ARIA live region(s)`,
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Screen Reader Support',
      passed: false,
      message: 'No ARIA live regions found',
      severity: 'warning'
    });
  }
  
  // Check for screen reader only content
  const srOnlyElements = document.querySelectorAll('.sr-only, [class*="sr-only"]');
  const hasSrOnlyContent = srOnlyElements.length > 0;
  
  if (hasSrOnlyContent) {
    results.push({
      test: 'Screen Reader Support',
      passed: true,
      message: `Found ${srOnlyElements.length} screen reader only element(s)`,
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Screen Reader Support',
      passed: false,
      message: 'No screen reader only content found',
      severity: 'info'
    });
  }
  
  // Check for proper ARIA roles
  const elementsWithRoles = document.querySelectorAll('[role]');
  const hasRoles = elementsWithRoles.length > 0;
  
  if (hasRoles) {
    results.push({
      test: 'Screen Reader Support',
      passed: true,
      message: `Found ${elementsWithRoles.length} element(s) with ARIA roles`,
      severity: 'info'
    });
  } else {
    results.push({
      test: 'Screen Reader Support',
      passed: false,
      message: 'No ARIA roles found',
      severity: 'warning'
    });
  }
  
  return results;
}

/**
 * Test form labels
 */
function testFormLabels(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  const formElements = document.querySelectorAll('input, textarea, select');
  
  formElements.forEach(element => {
    const hasLabel = element.hasAttribute('aria-label') || 
                    element.hasAttribute('aria-labelledby');
    
    if (!hasLabel) {
      const id = element.getAttribute('id');
      const hasAssociatedLabel = id ? document.querySelector(`label[for="${id}"]`) : false;
      
      if (!hasAssociatedLabel) {
        results.push({
          test: 'Form Labels',
          passed: false,
          message: 'Form element missing label',
          severity: 'error',
          element: element as HTMLElement
        });
      }
    }
  });
  
  return results;
}

/**
 * Test live regions
 */
function testLiveRegions(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  const liveRegions = document.querySelectorAll('[aria-live]');
  
  if (liveRegions.length === 0) {
    results.push({
      test: 'Live Regions',
      passed: false,
      message: 'No live regions found for dynamic content',
      severity: 'warning'
    });
  } else {
    results.push({
      test: 'Live Regions',
      passed: true,
      message: `Found ${liveRegions.length} live regions`,
      severity: 'info'
    });
  }
  
  return results;
}

/**
 * Test semantic HTML
 */
function testSemanticHTML(): A11yTestResult[] {
  const results: A11yTestResult[] = [];
  
  // Check for proper use of semantic elements
  const semanticElements = document.querySelectorAll('main, nav, section, article, aside, header, footer');
  
  if (semanticElements.length === 0) {
    results.push({
      test: 'Semantic HTML',
      passed: false,
      message: 'No semantic HTML elements found',
      severity: 'warning'
    });
  } else {
    results.push({
      test: 'Semantic HTML',
      passed: true,
      message: `Found ${semanticElements.length} semantic elements`,
      severity: 'info'
    });
  }
  
  // Check for proper use of roles
  const elementsWithRoles = document.querySelectorAll('[role]');
  results.push({
    test: 'Semantic HTML',
    passed: true,
    message: `Found ${elementsWithRoles.length} elements with ARIA roles`,
    severity: 'info'
  });
  
  return results;
}

/**
 * Generate accessibility report
 */
export function generateAccessibilityReport(): string {
  const testSuite = runAccessibilityTests();
  
  let report = `# ${testSuite.name}\n\n`;
  report += `## Summary\n`;
  report += `- ✅ Passed: ${testSuite.passed}\n`;
  report += `- ❌ Failed: ${testSuite.failed}\n`;
  report += `- ⚠️ Warnings: ${testSuite.warnings}\n\n`;
  
  report += `## Test Results\n\n`;
  
  const groupedTests = testSuite.tests.reduce((groups, test) => {
    if (!groups[test.test]) {
      groups[test.test] = [];
    }
    groups[test.test].push(test);
    return groups;
  }, {} as Record<string, A11yTestResult[]>);
  
  Object.entries(groupedTests).forEach(([testName, tests]) => {
    report += `### ${testName}\n\n`;
    
    tests.forEach(test => {
      const icon = test.passed ? '✅' : test.severity === 'error' ? '❌' : '⚠️';
      report += `${icon} ${test.message}\n`;
      
      if (test.element) {
        report += `   Element: ${test.element.tagName.toLowerCase()}`;
        if (test.element.id) report += `#${test.element.id}`;
        if (test.element.className) report += `.${test.element.className.split(' ').join('.')}`;
        report += `\n`;
      }
      report += `\n`;
    });
  });
  
  return report;
}

/**
 * Run keyboard-only navigation test
 */
export function testKeyboardNavigationAsync(): Promise<boolean> {
  return new Promise((resolve) => {
    // This would need to be implemented with actual keyboard event simulation
    // For now, we'll just return true as a placeholder
    resolve(true);
  });
}
