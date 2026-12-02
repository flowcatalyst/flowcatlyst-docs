<script setup>
// The permissions catalogue as a filterable table. Rendered on the server too, so without
// JavaScript the page is the complete table (the filters then do nothing).
import { computed, ref } from 'vue';

const props = defineProps({
	// [{ id, context, resource, action, roles: [role code] }]
	permissions: { type: Array, required: true },
	// [{ code, display, all }] — `all` for a role that holds the wildcard
	roles: { type: Array, required: true },
});

const query = ref('');
const context = ref('');
const role = ref('');

const contexts = computed(() => [...new Set(props.permissions.map((p) => p.context))].sort());
const wildcardRoles = computed(() => new Set(props.roles.filter((r) => r.all).map((r) => r.code)));

const rows = computed(() => {
	const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
	return props.permissions.filter((p) => {
		if (context.value && p.context !== context.value) return false;
		if (role.value && !wildcardRoles.value.has(role.value) && !p.roles.includes(role.value)) return false;
		return words.every((w) => p.id.toLowerCase().includes(w));
	});
});

const short = (code) => code.replace(/^platform:/, '');
</script>

<template>
	<div class="perm-table">
		<div class="perm-controls">
			<label>
				<span>Search</span>
				<input v-model="query" type="search" placeholder="e.g. client:view or dispatch" />
			</label>
			<label>
				<span>Context</span>
				<select v-model="context">
					<option value="">All contexts</option>
					<option v-for="c in contexts" :key="c" :value="c">{{ c }}</option>
				</select>
			</label>
			<label>
				<span>Granted by role</span>
				<select v-model="role">
					<option value="">Any role</option>
					<option v-for="r in roles" :key="r.code" :value="r.code">{{ r.display }} ({{ short(r.code) }})</option>
				</select>
			</label>
		</div>
		<p class="perm-count" aria-live="polite">{{ rows.length }} of {{ permissions.length }} permissions</p>
		<div class="perm-scroll">
			<table>
				<thead>
					<tr><th>Permission</th><th>Context</th><th>Resource</th><th>Action</th><th>Held by</th></tr>
				</thead>
				<tbody>
					<tr v-for="p in rows" :key="p.id">
						<td><code>{{ p.id }}</code></td>
						<td>{{ p.context }}</td>
						<td>{{ p.resource }}</td>
						<td>{{ p.action }}</td>
						<td>
							<span v-if="p.roles.length" class="perm-roles">
								<code v-for="r in p.roles" :key="r">{{ short(r) }}</code>
							</span>
							<span v-else class="perm-none">no built-in role</span>
						</td>
					</tr>
				</tbody>
			</table>
		</div>
		<p class="perm-note">Roles with the wildcard (<code>super-admin</code>) hold every permission and are not repeated in each row, except where a permission is listed explicitly in the role.</p>
	</div>
</template>

<style scoped>
.perm-table { margin: 1rem 0; font-size: var(--sl-text-sm); }
.perm-controls { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
.perm-controls label { display: flex; flex-direction: column; gap: 0.2rem; }
.perm-controls label:first-child { flex: 1 1 14rem; }
input, select { font: inherit; color: var(--sl-color-text); background: var(--sl-color-bg-nav); border: 1px solid var(--sl-color-gray-5); border-radius: 0.3rem; padding: 0.3rem 0.5rem; }
.perm-count, .perm-note { color: var(--sl-color-gray-3); margin: 0.5rem 0; }
.perm-scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--sl-color-hairline); vertical-align: top; }
th { font-weight: 600; white-space: nowrap; }
.perm-roles { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.perm-none { color: var(--sl-color-gray-3); }
</style>
