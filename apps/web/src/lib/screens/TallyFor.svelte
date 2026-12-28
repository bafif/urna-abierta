<script lang="ts">
  import { parseOperation, SCHEMA_VERSION, uuidv7, type Operation } from '@urna-abierta/domain';
  import { untrack } from 'svelte';
  import Ic from '../components/Ic.svelte';
  import Keypad from '../components/Keypad.svelte';
  import Pantalla from '../components/Pantalla.svelte';
  import { t } from '../i18n.svelte.ts';
  import { nav } from '../nav.svelte.ts';
  import { session } from '../session.svelte.ts';

  /** The count of a table left without its poll watcher, entered by whoever looks after it, one category at a time. */
  interface Props {
    table: string;
    name: string;
    category: { id: string; name: string; lists: { id: string; name: string }[] };
    total: number;
    envelopes: number | null;
  }
  let { table, name, category, total, envelopes }: Props = $props();

  // Whoever dictates the numbers may hang up halfway: what was typed waits here.
  const draftKey = untrack(() => `urna-abierta-escrutinio-${table}-${category.id}`);
  let values = $state<Record<string, string>>(JSON.parse(localStorage.getItem(draftKey) ?? '{}'));
  let index = $state(0);
  let saving = $state(false);
  let failed = $state(false);
  /** The same one when it is tried again: if the answer got lost, it does not count as a second version. */
  let operation: Operation | null = null;

  const current = $derived(category.lists[index]);
  const votes = $derived(category.lists.reduce((sum, list) => sum + Number(values[list.id] ?? 0), 0));

  function setValue(value: string) {
    if (!current) return;
    values = { ...values, [current.id]: value };
    operation = null;
    localStorage.setItem(draftKey, JSON.stringify($state.snapshot(values)));
  }

  function back() {
    if (index > 0) index -= 1;
    else nav.back();
  }

  async function save() {
    saving = true;
    failed = false;
    operation ??= parseOperation({
      id: uuidv7(),
      schema: SCHEMA_VERSION,
      table,
      device: `p-${uuidv7()}`,
      device_seq: 1,
      device_time: new Date().toISOString(),
      type: 'tally.submitted',
      payload: { category: category.id, results: Object.fromEntries(category.lists.map((list) => [list.id, Number(values[list.id] ?? 0)])) },
    });
    try {
      const { acked } = await session.api<{ acked: string[] }>('/sync/push', { method: 'POST', body: { table, operations: [operation] } });
      if (!operation || !acked.includes(operation.id)) throw new Error('refused');
      localStorage.removeItem(draftKey);
      nav.back();
    } catch {
      failed = true;
    }
    saving = false;
  }
</script>

{#if current}
  <Pantalla accion="escrutinio" volver onback={back} ojo={`${name} · ${t('tally.eyebrow', { category: category.name, n: index + 1, total: category.lists.length })}`} titulo={t('tally.question', { list: current.name })}>
    {#key current.id}
      <Keypad bind:value={() => values[current.id] ?? '', setValue} />
    {/key}
    {#snippet pie()}
      <button class="boton primario" onclick={() => (index += 1)}><Ic name="flecha" /><span>{t('next')}</span></button>
    {/snippet}
  </Pantalla>
{:else}
  <Pantalla accion="escrutinio" volver onback={back} ojo={`${name} · ${category.name}`} titulo={t('tally.review.title')} desliza>
    <div class="tarjetas compactas">
      {#each category.lists as list (list.id)}
        <div class="tarjeta fila-mesa"><strong>{list.name}</strong><span>{values[list.id] ?? 0}</span></div>
      {/each}
      <div class="tarjeta fila-mesa"><strong>{t('tally.review.total')}</strong><span data-testid="tally-total">{votes}</span></div>
    </div>
    {#if envelopes !== null}
      {#if envelopes === votes}
        <p class="resultado bien"><Ic name="tilde" />{t('tally.review.match', { count: envelopes })}</p>
      {:else}
        <p class="resultado mal" data-testid="tally-differs">{t('tallyFor.differ', { envelopes, votes })}</p>
      {/if}
    {/if}
    {#if total > 0 && votes > total}
      <p class="resultado mal" data-testid="tally-over-roll">{t('tally.review.overRoll', { votes, people: total })}</p>
    {/if}
    <p class="aviso-suave">{t('tallyFor.name', { name: session.me?.user.name ?? '' })}</p>
    {#if failed}<p class="problema" role="alert">{t('tallyFor.failed')}</p>{/if}
    {#snippet pie()}
      <button class="boton primario" disabled={saving} onclick={save}><Ic name="tilde" /><span>{t('save')}</span></button>
    {/snippet}
  </Pantalla>
{/if}
