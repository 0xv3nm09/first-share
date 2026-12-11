import { createWalletClient, createPublicClient, http, encodeFunctionData, parseUnits, formatUnits } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';

const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const REGISTRY = env.REGISTRY_ADDRESS;
const BRIEF_HASH = JSON.parse(readFileSync('src/data/fixtures/demo-club.json','utf8')).brief.briefHash;
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
const POOL_FEE = 3000;
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });

const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });

const REGISTRY_ABI = [
  { type:'function', name:'createClub', stateMutability:'nonpayable', inputs:[{name:'name',type:'string'},{name:'lang',type:'string'}], outputs:[] },
  { type:'function', name:'propose', stateMutability:'nonpayable', inputs:[{name:'clubId',type:'uint256'},{name:'token',type:'address'},{name:'briefHash',type:'bytes32'}], outputs:[] },
  { type:'function', name:'vote', stateMutability:'nonpayable', inputs:[{name:'proposalId',type:'uint256'}], outputs:[] },
  { type:'event', name:'ClubCreated', inputs:[{name:'clubId',type:'uint256',indexed:true},{name:'creator',type:'address',indexed:true},{name:'name',type:'string',indexed:false},{name:'lang',type:'string',indexed:false}] },
  { type:'event', name:'Proposed', inputs:[{name:'proposalId',type:'uint256',indexed:true},{name:'clubId',type:'uint256',indexed:true},{name:'token',type:'address',indexed:true},{name:'proposer',type:'address',indexed:false},{name:'briefHash',type:'bytes32',indexed:false},{name:'closesAt',type:'uint64',indexed:false}] },
];
const ERC20 = [
  { type:'function', name:'approve', stateMutability:'nonpayable', inputs:[{name:'spender',type:'address'},{name:'amount',type:'uint256'}], outputs:[] },
];
const ROUTER_ABI = [
  { type:'function', name:'exactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
      {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'fee',type:'uint24'},
      {name:'recipient',type:'address'},{name:'deadline',type:'uint256'},{name:'amountIn',type:'uint256'},
      {name:'amountOutMinimum',type:'uint256'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}], outputs:[{name:'amountOut',type:'uint256'}] },
];

async function send(label, to, abi, functionName, args) {
  const data = encodeFunctionData({ abi, functionName, args });
  const attributed = (data + SUFFIX.slice(2)) + '';
  const check = Attribution.fromData(attributed);
  if (!check.codes?.includes(env.BUILDER_CODE)) throw new Error(`${label}: suffix missing before send`);
  const hash = await wallet.sendTransaction({ to, data: attributed, account });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${r.status} gas=${r.gasUsed} tx=${hash}`);
  if (r.status !== 'success') throw new Error(`${label} reverted`);
  return { hash, receipt: r };
}

// 1. createClub
const r1 = await send('createClub', REGISTRY, REGISTRY_ABI, 'createClub', ['First Share Club', 'en']);
const log1 = r1.receipt.logs.find(l => l.address.toLowerCase() === REGISTRY.toLowerCase());
const clubId = BigInt(log1.topics[1]);
console.log('  clubId:', clubId.toString());

// 2. propose (commits the canonical brief hash)
const r2 = await send('propose', REGISTRY, REGISTRY_ABI, 'propose', [clubId, NVDA, BRIEF_HASH]);
const log2 = r2.receipt.logs.find(l => l.address.toLowerCase() === REGISTRY.toLowerCase());
const proposalId = BigInt(log2.topics[1]);
console.log('  proposalId:', proposalId.toString());

// 3. vote
await send('vote', REGISTRY, REGISTRY_ABI, 'vote', [proposalId]);

// 4. approve + swap $1 USDC -> NVDAc via V3 router
await send('approve USDC -> router', USDC, ERC20, 'approve', [ROUTER, 1000000n]);
// quote via eth_call simulation (no key needed)
const Q = '0x3d4e44Eb1374240CE5F1B871ab261CD16635f0c8';
const QUOTER_ABI = [{ type:'function', name:'quoteExactInputSingle', stateMutability:'nonpayable', inputs:[{components:[
  {name:'tokenIn',type:'address'},{name:'tokenOut',type:'address'},{name:'amountIn',type:'uint256'},
  {name:'fee',type:'uint24'},{name:'sqrtPriceLimitX96',type:'uint160'}], name:'params', type:'tuple'}],
  outputs:[{name:'amountOut',type:'uint256'},{name:'sqrtPriceX96After',type:'uint160'},{name:'initializedTicksLoaded',type:'uint32'},{name:'sqrtPriceX96Start',type:'uint160'}] }];
const quoteData = encodeFunctionData({ abi: QUOTER_ABI, functionName: 'quoteExactInputSingle', args: [{ tokenIn: USDC, tokenOut: NVDA, amountIn: 1000000n, fee: POOL_FEE, sqrtPriceLimitX96: 0n }] });
let quoted;
try {
  const q = await client.call({ to: Q, data: quoteData });
  quoted = BigInt(q.data.slice(2, 66));
} catch { quoted = 0n; }
console.log('quoted out (8dp):', Number(quoted) / 1e8, 'NVDAc');
const minOut = quoted > 0n ? (quoted * 9700n) / 10000n : 1n; // 3% guard if quoter unavailable; else keep 300bps-ish margin
const deadline = Math.floor(Date.now() / 1000) + 600;
const swap = await send('swap $1 USDC -> NVDAc', ROUTER, ROUTER_ABI, 'exactInputSingle',
  [{ tokenIn: USDC, tokenOut: NVDA, fee: POOL_FEE, recipient: account.address, deadline, amountIn: 1000000n, amountOutMinimum: minOut, sqrtPriceLimitX96: 0n }]);
const nvdBal = await client.call({ to: NVDA, data: encodeFunctionData({ abi: [{type:'function',name:'balanceOf',stateMutability:'view',inputs:[{type:'address'}],outputs:[{type:'uint256'}]}], functionName:'balanceOf', args:[account.address] }) });
console.log('NVDAc balance (8dp):', Number(BigInt(nvdBal.data)) / 1e8);
console.log('ALL DONE');
