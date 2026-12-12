import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const CODE = env.BUILDER_CODE;
const REGISTRY = env.REGISTRY_ADDRESS;
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const BRIEF_HASH = JSON.parse(readFileSync('src/data/fixtures/demo-club.json','utf8')).brief.briefHash;
const SUFFIX = Attribution.toDataSuffix({ codes: [CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
const ABI = [
  { type:'function', name:'propose', stateMutability:'nonpayable', inputs:[{name:'clubId',type:'uint256'},{name:'token',type:'address'},{name:'briefHash',type:'bytes32'}], outputs:[] },
  { type:'function', name:'vote', stateMutability:'nonpayable', inputs:[{name:'proposalId',type:'uint256'}], outputs:[] },
  { type:'event', name:'Proposed', inputs:[{name:'proposalId',type:'uint256',indexed:true},{name:'clubId',type:'uint256',indexed:true},{name:'token',type:'address',indexed:true},{name:'proposer',type:'address',indexed:false},{name:'briefHash',type:'bytes32',indexed:false},{name:'closesAt',type:'uint64',indexed:false}] },
];
async function send(label, fn, args) {
  const data = encodeFunctionData({ abi: ABI, functionName: fn, args });
  const attributed = data + SUFFIX.slice(2);
  if (!Attribution.fromData(attributed).codes?.includes(CODE)) throw new Error(label + ': real code missing');
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'latest' });
      const hash = await wallet.sendTransaction({ to: REGISTRY, data: attributed, account, nonce: BigInt(Number(nonce) + attempt) });
      const r = await client.waitForTransactionReceipt({ hash });
      console.log(`${label}: ${r.status} gas=${r.gasUsed} tx=${hash}`);
      if (r.status !== 'success') throw new Error(label + ' reverted');
      return r;
    } catch (err) {
      if (/nonce/i.test(String(err))) { console.log(label + ': nonce retry ' + (attempt + 1)); continue; }
      throw err;
    }
  }
  throw new Error(label + ': nonce retries exhausted');
}
const r2 = await send('propose (real code)', 'propose', [1n, NVDA, BRIEF_HASH]);
const proposalId = BigInt(r2.logs.find(l => l.address.toLowerCase() === REGISTRY.toLowerCase()).topics[1]);
console.log('  proposalId:', proposalId.toString());
await send('vote (real code)', 'vote', [proposalId]);
console.log('ATTRIBUTED CHAIN COMPLETE — every tx carries bc_ddtgtqp6');
