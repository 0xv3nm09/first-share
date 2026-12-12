import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const CODE = env.BUILDER_CODE;
const REGISTRY = env.REGISTRY_ADDRESS;
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const SUFFIX = Attribution.toDataSuffix({ codes: [CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
const ABI = [
  { type:'function', name:'createClub', stateMutability:'nonpayable', inputs:[{name:'name',type:'string'},{name:'lang',type:'string'}], outputs:[] },
  { type:'function', name:'propose', stateMutability:'nonpayable', inputs:[{name:'clubId',type:'uint256'},{name:'token',type:'address'},{name:'briefHash',type:'bytes32'}], outputs:[] },
  { type:'function', name:'vote', stateMutability:'nonpayable', inputs:[{name:'proposalId',type:'uint256'}], outputs:[] },
  { type:'event', name:'ClubCreated', inputs:[{name:'clubId',type:'uint256',indexed:true},{name:'creator',type:'address',indexed:true},{name:'name',type:'string',indexed:false},{name:'lang',type:'string',indexed:false}] },
  { type:'event', name:'Proposed', inputs:[{name:'proposalId',type:'uint256',indexed:true},{name:'clubId',type:'uint256',indexed:true},{name:'token',type:'address',indexed:true},{name:'proposer',type:'address',indexed:false},{name:'briefHash',type:'bytes32',indexed:false},{name:'closesAt',type:'uint64',indexed:false}] },
];
async function send(label, to, fn, args, outLog) {
  const data = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const attributed = data + SUFFIX.slice(2);
  const chk = Attribution.fromData(attributed);
  if (!chk.codes?.includes(CODE)) throw new Error(label + ': real code missing');
  const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'latest' });
  const hash = await wallet.sendTransaction({ to, data: attributed, account, nonce });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${r.status} gas=${r.gasUsed} tx=${hash}${outLog ? ' ' + outLog(r) : ''}`);
  if (r.status !== 'success') throw new Error(label + ' reverted');
  return r;
}
// club 2 — the attributed one
const r1 = await send('createClub (real code)', REGISTRY, 'createClub', ['First Share Club', 'en'],
  (r) => 'clubId=' + BigInt(r.logs.find(l => l.address.toLowerCase() === REGISTRY.toLowerCase()).topics[1]).toString());
// proposal on the new club — reuse the canonical brief hash
const BRIEF_HASH = JSON.parse(readFileSync('src/data/fixtures/demo-club.json','utf8')).brief.briefHash;
const clubCount = await client.readContract({ address: REGISTRY, abi: [{type:'function',name:'clubCount',stateMutability:'view',inputs:[],outputs:[{type:'uint256'}]}], functionName: 'clubCount' });
const newId = clubCount - 1n;
const r2 = await send('propose (real code)', REGISTRY, 'propose', [newId, NVDA, BRIEF_HASH]);
const proposalId = BigInt(r2.receipt.logs.find(l => l.address.toLowerCase() === REGISTRY.toLowerCase()).topics[1]);
console.log('  proposalId:', proposalId.toString());
await send('vote (real code)', REGISTRY, 'vote', [proposalId]);
console.log('ATTRIBUTED TXS DONE — all carry bc_ddtgtqp6');
