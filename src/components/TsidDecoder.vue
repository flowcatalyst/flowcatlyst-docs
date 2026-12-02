<script setup>
// Decodes a FlowCatalyst TSID: optional "xxx_" type prefix + 13 Crockford Base32 characters.
// Layout (64 bits): 42-bit millisecond timestamp (Unix epoch), 12-bit sequence, 10-bit random.
import { computed, ref } from 'vue';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const input = ref('clt_0HZXEQ5Y8JY5Z');

const result = computed(() => {
	const raw = input.value.trim();
	if (!raw) return null;
	const m = /^(?:([a-z]{2,4})_)?([0-9A-Za-z]{13})$/.exec(raw);
	if (!m) return { error: 'Expected an optional lower-case prefix and underscore, then 13 characters.' };
	let value = 0n;
	for (const ch of m[2].toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1')) {
		const i = ALPHABET.indexOf(ch);
		if (i < 0) return { error: `"${ch}" is not a Crockford Base32 character.` };
		value = (value << 5n) | BigInt(i);
	}
	value &= (1n << 64n) - 1n;
	const millis = Number(value >> 22n);
	const date = new Date(millis);
	return {
		prefix: m[1] ?? '(none)',
		iso: Number.isNaN(date.getTime()) ? 'out of range' : date.toISOString(),
		millis,
		sequence: Number((value >> 10n) & 0xfffn),
		random: Number(value & 0x3ffn),
	};
});
</script>

<template>
	<div class="fc-widget">
		<label for="tsid-input"><strong>TSID</strong></label>
		<input id="tsid-input" v-model="input" type="text" spellcheck="false" autocomplete="off" style="display: block; width: 100%; margin-block: 0.5rem; padding: 0.4rem; font-family: var(--sl-font-mono)" />
		<p v-if="result && result.error" role="alert">{{ result.error }}</p>
		<table v-else-if="result">
			<tbody>
				<tr><th scope="row">Prefix</th><td><code>{{ result.prefix }}</code></td></tr>
				<tr><th scope="row">Created at (UTC)</th><td><code>{{ result.iso }}</code></td></tr>
				<tr><th scope="row">Milliseconds since Unix epoch</th><td><code>{{ result.millis }}</code></td></tr>
				<tr><th scope="row">Sequence (12 bits)</th><td><code>{{ result.sequence }}</code></td></tr>
				<tr><th scope="row">Random (10 bits)</th><td><code>{{ result.random }}</code></td></tr>
			</tbody>
		</table>
	</div>
</template>
