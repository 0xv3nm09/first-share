import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const REGISTRY = env.REGISTRY_ADDRESS;
const ABI = [
  { type:'event', name:'ClubCreated', inputs:[{name:'clubId',type:'uint256',indexed:true},{name:'creator',type:'address',indexed:true},{name:'name',type:'string',indexed:false},{name:'lang',type:'string',indexed:false}] },
  { type:'event', name:'Joined', inputs:[{name:'clubId',type:'uint256',indexed:true},{name:'member',type:'address',indexed:true}] },
  { type:'event', name:'Proposed', inputs:[{name:'proposalId',type:'uint256',indexed:true},{name:'clubId',type:'uint256',indexed:true},{name:'token',type:'address',indexed:true},{name:'proposer',type:'address',indexed:false},{name:'briefHash',type:'bytes32',indexed:false},{name:'closesAt',type:'uint64',indexed:false}] },
  { type:'event', name:'Voted', inputs:[{name:'proposalId',type:'uint256',indexed:true},{name:'clubId',type:'uint256',indexed:true},{name:'voter',type:'address',indexed:true}] },
];
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const from = BigInt(env.DEPLOY_BLOCK);
const to = await client.getBlockNumber();
console.log('from', from.toString(), 'to', to.toString(), '→ span', (to - from).toString());
const logs = await client.getContractEvents({ address: REGISTRY, abi: ABI, fromBlock: from, toBlock: to });
console.log('events found:', logs.length);
for (const l of logs) console.log(' ', l.eventName, 'block', l.blockNumber?.toString());
console.log('RPC_URL used:', env.RPC_URL);
