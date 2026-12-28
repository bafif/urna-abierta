<script lang="ts">
  import Ic from '../components/Ic.svelte';
  import Keypad from '../components/Keypad.svelte';
  import Options from '../components/Options.svelte';
  import Pantalla from '../components/Pantalla.svelte';
  import { app } from '../app.svelte.ts';
  import { untrack } from 'svelte';
  import { formatDay, formatDayShort, t } from '../i18n.svelte.ts';
  import { nav } from '../nav.svelte.ts';
  import { session } from '../session.svelte.ts';

  /** The day whose count is being corrected, if this is a correction. */
  let { correcting }: { correcting?: string } = $props();

  // A correction starts from what was counted, and compares with what was crossed out that day.
  const before = untrack(() => (correcting ? app.envelopesOf(correcting) : null));
  let typed = $state(before ? String(before.envelopes) : '');
  let failed = $state(false);

  // Asked only when an earlier day is missing: counted after midnight, or the next morning, they are of that day.
  const choices = untrack(() => {
    const own = app.table?.shift ?? app.table?.days ?? [];
    return [...app.uncountedDays, ...(own.includes(app.today) && !app.countedDays.has(app.today) ? [app.today] : [])];
  });
  const asks = untrack(() => !correcting) && choices.length > 1;
  let day = $state(untrack(() => correcting ?? choices[0] ?? app.today));
  let asking = $state(asks);
  const late = $derived(!correcting && day !== app.today);

  const count = $derived(typed === '' ? null : Number(typed));
  const marked = $derived(before ? before.marked : late ? app.markedBy(day) : app.markedCount);
  const chief = $derived(session.me?.contact?.name.split(' ')[0] ?? '');

  async function save() {
    if (count === null) return;
    failed = !(await app.countEnvelopes(day, count, marked));
    if (failed) return;
    if (!correcting) return nav.back();
    app.noteCorrection();
    nav.home();
  }
</script>

{#if asking}
  <Pantalla accion="sobres" volver aviso titulo={t('envelopes.which')} bajada={t('envelopes.which.text', { day: formatDay(choices[0]!) })}>
    <Options items={choices.map((choice) => ({ id: choice, title: formatDay(choice), detail: choice === app.today ? t('envelopes.today') : undefined }))} bind:value={day} />
    {#snippet pie()}
      <button class="boton primario" onclick={() => (asking = false)}><Ic name="flecha" /><span>{t('next')}</span></button>
    {/snippet}
  </Pantalla>
{:else}
<Pantalla
  accion="sobres"
  volver
  onback={() => (asks ? (asking = true) : nav.back())}
  aviso
  ojo={correcting ? t('correct.of', { what: t('correct.envelopes', { day: formatDayShort(correcting) }) }) : late || asks ? t('correct.envelopes', { day: formatDayShort(day) }) : undefined}
  titulo={t('envelopes.title')}
  bajada={before ? `${t('correct.before', { count: before.envelopes })} ${chief ? t('correct.tell', { name: chief }) : t('correct.tell.noName')}` : t('envelopes.text')}
>
  <Keypad bind:value={typed} />
  {#if count !== null}
    {#if count === marked}
      <p class="resultado bien" data-testid="envelopes-result"><Ic name="tilde" />{t('envelopes.match', { count: marked })}</p>
    {:else}
      <p class="resultado mal" data-testid="envelopes-result">{t('envelopes.differ', { marked, count })}</p>
    {/if}
  {/if}
  {#if failed}<p class="problema" role="alert">{t('save.failedShort')}</p>{/if}
  {#snippet pie()}
    <button class="boton primario" disabled={count === null} onclick={save}><Ic name="tilde" /><span>{correcting ? t('correct.save') : t('save')}</span></button>
  {/snippet}
</Pantalla>
{/if}
