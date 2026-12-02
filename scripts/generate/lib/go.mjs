// A small Go tokenizer and helpers, enough to read the platform's literal-heavy files (constant
// blocks, role and tool registrations, Prometheus option structs) without a Go toolchain.
// It is not a parser: callers pattern-match on token runs.

/** Decode the escapes of an interpreted Go string literal body. */
function unescape(body) {
	return body.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_, e) => {
		if (e[0] === 'u' || e[0] === 'x') return String.fromCharCode(parseInt(e.slice(1), 16));
		return { n: '\n', t: '\t', r: '\r', '"': '"', '\\': '\\', "'": "'" }[e] ?? e;
	});
}

/**
 * Tokenize Go source. Tokens: { k, v, line }.
 * k: 'str' (v decoded), 'id', 'num', 'p' (punctuation / operator), 'c' (comment, v = text without markers).
 */
export function tokenize(src) {
	const out = [];
	let i = 0;
	let line = 1;
	const n = src.length;
	while (i < n) {
		const ch = src[i];
		if (ch === '\n') { line++; i++; continue; }
		if (/\s/.test(ch)) { i++; continue; }
		if (ch === '/' && src[i + 1] === '/') {
			let j = src.indexOf('\n', i);
			if (j < 0) j = n;
			out.push({ k: 'c', v: src.slice(i + 2, j).replace(/^ /, ''), line });
			i = j;
			continue;
		}
		if (ch === '/' && src[i + 1] === '*') {
			const j = src.indexOf('*/', i + 2);
			const end = j < 0 ? n : j + 2;
			out.push({ k: 'c', v: src.slice(i + 2, j < 0 ? n : j).trim(), line });
			line += (src.slice(i, end).match(/\n/g) ?? []).length;
			i = end;
			continue;
		}
		if (ch === '"') {
			let j = i + 1;
			while (j < n && src[j] !== '"') j += src[j] === '\\' ? 2 : 1;
			out.push({ k: 'str', v: unescape(src.slice(i + 1, j)), line });
			i = j + 1;
			continue;
		}
		if (ch === '`') {
			const j = src.indexOf('`', i + 1);
			const body = src.slice(i + 1, j < 0 ? n : j);
			out.push({ k: 'str', v: body, raw: true, line });
			line += (body.match(/\n/g) ?? []).length;
			i = (j < 0 ? n : j) + 1;
			continue;
		}
		if (ch === "'") {
			let j = i + 1;
			while (j < n && src[j] !== "'") j += src[j] === '\\' ? 2 : 1;
			out.push({ k: 'num', v: src.slice(i, j + 1), line });
			i = j + 1;
			continue;
		}
		const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 80));
		if (id) { out.push({ k: 'id', v: id[0], line }); i += id[0].length; continue; }
		const num = /^[0-9][0-9A-Za-z_.]*/.exec(src.slice(i, i + 40));
		if (num) { out.push({ k: 'num', v: num[0], line }); i += num[0].length; continue; }
		const op = /^(:=|\.\.\.|&&|\|\||==|!=|<=|>=|<-|\+\+|--|[-+*/%&|^<>=!:;,.(){}[\]~])/.exec(src.slice(i, i + 3));
		out.push({ k: 'p', v: op ? op[0] : ch, line });
		i += op ? op[0].length : 1;
	}
	return out;
}

const OPEN = { '(': ')', '[': ']', '{': '}' };

/** Index of the bracket closing the one at tokens[i], or -1. */
export function matchClose(tokens, i) {
	const open = tokens[i].v;
	const close = OPEN[open];
	let depth = 0;
	for (let j = i; j < tokens.length; j++) {
		const t = tokens[j];
		if (t.k !== 'p') continue;
		if (t.v === open) depth++;
		else if (t.v === close && --depth === 0) return j;
	}
	return -1;
}

/** Split tokens (start inclusive, end exclusive) at top-level commas. Comment tokens are dropped. */
export function splitTop(tokens, start, end) {
	const parts = [[]];
	let depth = 0;
	for (let j = start; j < end; j++) {
		const t = tokens[j];
		if (t.k === 'c') continue;
		if (t.k === 'p' && '([{'.includes(t.v)) depth++;
		if (t.k === 'p' && ')]}'.includes(t.v)) depth--;
		if (t.k === 'p' && t.v === ',' && depth === 0) parts.push([]);
		else parts[parts.length - 1].push(t);
	}
	return parts.filter((p) => p.length);
}

/** The value of a token run made only of string literals joined with `+`, else null. */
export function strConcat(toks) {
	const t = toks.filter((x) => x.k !== 'c');
	if (!t.length) return null;
	let s = '';
	for (let i = 0; i < t.length; i++) {
		if (i % 2 === 0) {
			if (t[i].k !== 'str') return null;
			s += t[i].v;
		} else if (!(t[i].k === 'p' && t[i].v === '+')) return null;
	}
	return t.length % 2 === 1 ? s : null;
}

/** Every string literal in a token run, in order. */
export const strings = (toks) => toks.filter((t) => t.k === 'str').map((t) => t.v);

/**
 * Key/value pairs of a composite literal body: `Name: "x", Help: "y"` -> { Name, Help } (string
 * concatenations resolved). Only top-level keys; values that are not plain strings are skipped.
 */
export function keyedStrings(tokens, start, end) {
	const out = {};
	for (const part of splitTop(tokens, start, end)) {
		if (part[0]?.k === 'id' && part[1]?.k === 'p' && part[1].v === ':') {
			const v = strConcat(part.slice(2));
			if (v !== null) out[part[0].v] = v;
		}
	}
	return out;
}

/**
 * Comment text directly above tokens[i] (consecutive lines ending on the line before it).
 * Returns '' when there is none.
 */
export function leadingComment(tokens, i) {
	const lines = [];
	let want = tokens[i].line - 1;
	for (let j = i - 1; j >= 0 && tokens[j].k === 'c' && tokens[j].line === want && tokens[j - 1]?.line !== tokens[j].line; j--, want--) lines.unshift(tokens[j].v);
	return lines.join(' ').replace(/\s+/g, ' ').trim();
}
