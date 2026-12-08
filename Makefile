.PHONY: setup dev check test test-contracts build deploy-sepolia deploy-mainnet

setup:                ## install app deps and fetch contract deps
	npm install
	cd contracts && forge install foundry-rs/forge-std --no-git

dev:                  ## run the app at http://localhost:3000
	npm run dev

check:                ## exactly what CI runs
	npx tsc --noEmit
	npx eslint .
	npm test
	cd contracts && forge test

test:
	npm test

test-contracts:
	cd contracts && forge test -vv

build:
	npm run build

deploy-sepolia:       ## rehearse here first — never deploy to mainnet untested
	cd contracts && forge create src/ClubRegistry.sol:ClubRegistry \
	  --rpc-url $${BASE_SEPOLIA_RPC_URL:-https://sepolia.base.org} \
	  --account firstshare-deployer --broadcast

deploy-mainnet:       ## chain 8453; verify in the same step
	cd contracts && forge create src/ClubRegistry.sol:ClubRegistry \
	  --rpc-url $${RPC_URL:-https://mainnet.base.org} \
	  --account firstshare-deployer --broadcast --verify \
	  --etherscan-api-key $${ETHERSCAN_API_KEY}
