import { createWalletClient, createPublicClient, http, encodeFunctionData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const NVDA = '0xb20000000000000000000078ee7ce2fE4908108C';
const ROUTER = '0x2626664c2603336E57B271c5C0b26F421741e481';
const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const client = createPublicClient({ chain: base, transport: http(env.RPC_URL ?? 'https://mainnet.base.org') });
const wallet = createWalletClient({ chain: base, transport: http('https://mainnet.base.org'), account });
const ALLOWANCE_ABI = [{ type:'function', name:'allowance', stateMutability:'view', inputs:[{type:'address'},{type:'address'},{type:'address'}], outputs:[{name:'amount',type:'uint160'},{name:'expiration',type:'uint48'},{name:'nonce',type:'uint48'}] }];
const P2_ABI = [{ type:'function', name:'approve', stateMutability:'nonpayable', inputs:[{name:'token',type:'address'},{name:'spender',type:'address'},{name:'amount',type:'uint160'},{name:'expiration',type:'uint48'}],outputs:[]}];
const [amt, exp] = await client.readContract({ address: PERMIT2, abi: ALLOWANCE_ABI, functionName: 'allowance', args: [account.address, USDC, ROUTER] });
console.log('current Permit2 allowance: amount', amt.toString(), '| expiration', exp.toString(), '| now', Math.floor(Date.now()/1000));
const nowSec = Math.floor(Date.now()/1000);
const alive = amt > 0n && BigInt(exp) > BigInt(nowSec);
if (!alive) {
  console.log('allowance dead/zero — re-approving with max expiration');
  const data = encodeFunctionData({ abi: P2_ABI, functionName: 'approve', args: [USDC, ROUTER, 2n**160n - 1n, 2n**48n - 1n] });
  const attributed = data + SUFFIX.slice(2);
  const nonce = await client.getTransactionCount({ address: account.address, blockTag: 'latest' });
  const hash = await wallet.sendTransaction({ to: PERMIT2, data: attributed, account, nonce });
  const r = await client.waitForTransactionReceipt({ hash });
  console.log(`Permit2 re-approve: ${r.status} gas=${r.gasUsed} tx=${hash}`);
  if (r.status !== 'success') throw new Error('revert');
} else {
  console.log('allowance alive — skipping');
}
const [amt2, exp2] = await client.readContract({ address: PERMIT2, abi: ALLOWANCE_ABI, functionName: 'allowance', args: [account.address, USDC, ROUTER] });
console.log('after: amount', amt2.toString(), '| expiration', exp2.toString());
