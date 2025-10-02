#!/bin/bash

# Mass Import Script for Pack Files
# Usage: ./scripts/mass-import.sh [server_url] [packs_directory]
# Example: ./scripts/mass-import.sh http://localhost:8787 packs/

set -e

# Default values
SERVER_URL=${1:-"http://localhost:8787"}
PACKS_DIR=${2:-"packs"}
API_ENDPOINT="$SERVER_URL/api/admin/questions/import"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting mass import of pack files...${NC}"
echo -e "${BLUE}Server: $SERVER_URL${NC}"
echo -e "${BLUE}Packs directory: $PACKS_DIR${NC}"
echo ""

# Check if packs directory exists
if [ ! -d "$PACKS_DIR" ]; then
    echo -e "${RED}❌ Error: Packs directory '$PACKS_DIR' does not exist${NC}"
    exit 1
fi

# Check if jq is installed
if ! command -v jq &> /dev/null; then
    echo -e "${RED}❌ Error: jq is required but not installed. Please install jq first.${NC}"
    echo "On Ubuntu/Debian: sudo apt-get install jq"
    echo "On macOS: brew install jq"
    echo "On Windows: choco install jq"
    exit 1
fi

# Count total files
TOTAL_FILES=$(find "$PACKS_DIR" -name "pack_*.json" | wc -l)
if [ "$TOTAL_FILES" -eq 0 ]; then
    echo -e "${YELLOW}⚠️  No pack_*.json files found in '$PACKS_DIR'${NC}"
    exit 0
fi

echo -e "${BLUE}📦 Found $TOTAL_FILES pack files to import${NC}"
echo ""

# Initialize counters
SUCCESS_COUNT=0
ERROR_COUNT=0
TOTAL_QUESTIONS=0

# Process each pack file
for f in "$PACKS_DIR"/pack_*.json; do
    if [ ! -f "$f" ]; then
        continue
    fi
    
    FILENAME=$(basename "$f")
    echo -e "${YELLOW}📁 Importing $FILENAME...${NC}"
    
    # Make the API call
    RESPONSE=$(curl -s -X POST "$API_ENDPOINT" \
        -H "Content-Type: application/json" \
        --data-binary "@$f" 2>/dev/null)
    
    # Check if curl command succeeded
    CURL_EXIT_CODE=$?
    if [ $CURL_EXIT_CODE -ne 0 ]; then
        echo -e "${RED}❌ Failed to connect to server (curl exit code: $CURL_EXIT_CODE)${NC}"
        ((ERROR_COUNT++))
        continue
    fi
    
    # Parse response with jq
    if echo "$RESPONSE" | jq . >/dev/null 2>&1; then
        # Valid JSON response
        INSERTED=$(echo "$RESPONSE" | jq -r '.inserted // 0')
        ERRORS=$(echo "$RESPONSE" | jq -r '.errors // [] | length')
        
        if [ "$INSERTED" -gt 0 ]; then
            echo -e "${GREEN}✅ Successfully imported $INSERTED questions${NC}"
            ((SUCCESS_COUNT++))
            TOTAL_QUESTIONS=$((TOTAL_QUESTIONS + INSERTED))
        else
            echo -e "${YELLOW}⚠️  No questions imported${NC}"
        fi
        
        if [ "$ERRORS" -gt 0 ]; then
            echo -e "${YELLOW}⚠️  $ERRORS validation errors found${NC}"
            echo "$RESPONSE" | jq -r '.errors[]? | "  - \(.index): \(.msg)"'
        fi
        
        # Show any other important info from response
        if echo "$RESPONSE" | jq -e '.packCatalogId' >/dev/null 2>&1; then
            PACK_CATALOG_ID=$(echo "$RESPONSE" | jq -r '.packCatalogId')
            echo -e "${BLUE}📋 Pack catalog ID: $PACK_CATALOG_ID${NC}"
        fi
        
    else
        # Invalid JSON response
        echo -e "${RED}❌ Invalid response from server:${NC}"
        echo "$RESPONSE"
        ((ERROR_COUNT++))
    fi
    
    echo ""
done

# Summary
echo -e "${BLUE}📊 Import Summary:${NC}"
echo -e "${GREEN}✅ Successful imports: $SUCCESS_COUNT${NC}"
echo -e "${RED}❌ Failed imports: $ERROR_COUNT${NC}"
echo -e "${BLUE}📦 Total questions imported: $TOTAL_QUESTIONS${NC}"

if [ $ERROR_COUNT -eq 0 ]; then
    echo -e "${GREEN}🎉 All imports completed successfully!${NC}"
    exit 0
else
    echo -e "${YELLOW}⚠️  Some imports failed. Check the output above for details.${NC}"
    exit 1
fi

