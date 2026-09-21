.PHONY: all cards rulebook pdf test clean dev install cards-cambrian cards-human cards-evo cards-parallel help

# Default target: everything (rulebook is built once; pdf depends on it)
all: pdf

# Dependencies are installed when the node_modules stamp is older than the lockfile.
node_modules: package.json package-lock.json
	npm install
	@touch node_modules

install: node_modules

# Generate all HTML cards + print sheets
cards: node_modules
	node scripts/build.js cards

# Generate HTML rulebook
rulebook: node_modules
	node scripts/build.js rulebook

# Generate PDFs (rulebook + card sheets) from the built HTML
pdf: cards rulebook
	node scripts/build.js pdf

# Run the parser/generator tests
test: node_modules
	npm test

# Development watch mode (cards + rulebook, no PDFs)
dev: node_modules
	node scripts/build.js dev

# Clean generated files
clean:
	rm -rf dist/

# Individual deck targets for parallel execution
cards-cambrian: node_modules
	node scripts/build.js cards --deck cambrian

cards-human: node_modules
	node scripts/build.js cards --deck human

cards-evo: node_modules
	node scripts/build.js cards --deck evo

# Parallel card generation
cards-parallel: node_modules
	$(MAKE) -j3 cards-cambrian cards-human cards-evo

# Help target
help:
	@echo "Available targets:"
	@echo "  all            - Build everything (cards, rulebook, pdfs)"
	@echo "  cards          - Generate HTML cards for all decks"
	@echo "  rulebook       - Generate HTML rulebook"
	@echo "  pdf            - Generate all PDFs (rulebook + card sheets)"
	@echo "  test           - Run the test suite"
	@echo "  dev            - Watch mode for development"
	@echo "  clean          - Remove dist/ directory"
	@echo "  install        - Install npm dependencies"
	@echo "  cards-parallel - Build all deck cards in parallel"
	@echo "  help           - Show this help"
	@echo ""
	@echo "Output files:"
	@echo "  dist/index.html                - Landing page"
	@echo "  dist/phylogenius-rulebook.pdf  - Complete rulebook"
	@echo "  dist/cambrian-cards.pdf        - Cambrian deck print sheets"
	@echo "  dist/human-cards.pdf           - Human genetics print sheets"
	@echo "  dist/evo-cards.pdf             - Universal evo print sheets"
