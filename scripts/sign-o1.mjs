import { createWalletClient, parseTransaction, http } from 'viem';
import { base } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { Attribution } from 'ox/erc8021';
import { readFileSync } from 'node:fs';
import { writeFileSync } from 'node:fs';
const env = Object.fromEntries(readFileSync('.env.local','utf8').split('\n').filter(l=>l.includes('=')&&!l.startsWith('#')).map(l=>[l.slice(0,l.indexOf('=')),l.slice(l.indexOf('=')+1).trim()]));
const SUFFIX = Attribution.toDataSuffix({ codes: [env.BUILDER_CODE] });
const account = privateKeyToAccount(env.DEPLOYER_PRIVATE_KEY);
const wallet = createWalletClient({ chain: base, transport: http('https://base.drpc.org'), account });

const d = JSON.parse(readFileSync('/tmp/o1-order3-full.json', 'utf8'));
const unsigned = d.transactions[0].unsigned;
const txId = d.transactions[0].id;
const batchId = d.id;
const parsed = parseTransaction(unsigned);
console.log('parsed: to', parsed.to, '| value', parsed.value?.toString(), '| gas', parsed.gas?.toString(), '| nonce', parsed.nonce, '| dataLen', (parsed.data?.length ?? 2) - 2);

const withSuffix = {
  ...parsed,
  data: (parsed.data ?? '0x') + SUFFIX.slice(2),
  nonce: BigInt(process.argv[2]),           // exact pending nonce
  maxFeePerGas: 200000000n,                  // 0.2 gwei — well above base fee
  maxPriorityFeePerGas: 50000000n,           // 0.05 gwei
};
const signed = await wallet.signTransaction(withSuffix);
console.log('signed length:', signed.length);
writeFileSync('/tmp/o1-signed.txt', signed);
console.log('BATCH_ID=' + batchId);
console.log('TX_ID=' + txId);
