<script lang="ts">
  import Ic from '../components/Ic.svelte';
  import Options from '../components/Options.svelte';
  import Pantalla from '../components/Pantalla.svelte';
  import { t } from '../i18n.svelte.ts';
  import { nav } from '../nav.svelte.ts';
  import { session } from '../session.svelte.ts';

  let choice = $state<string | null>(session.me?.closedAlerts ? 'closed' : 'open');
  let failed = $state(false);

  const items = $derived([
    { id: 'open', title: t('closedAlerts.party.no'), detail: t('closedAlerts.party.no.detail') },
    { id: 'closed', title: t('closedAlerts.party.yes'), detail: t('closedAlerts.party.yes.detail') },
  ]);

  async function save() {
    failed = false;
    try {
      await session.api('/alerts/closed', { method: 'PUT', body: { enabled: choice === 'closed' } });
      await session.refresh();
      nav.back();
    } catch {
      failed = true;
    }
  }
</script>

<Pantalla accion="seguridad" volver titulo={t('closedAlerts.title')} bajada={t('closedAlerts.text')} desliza>
  <Options {items} bind:value={choice} />
  {#if failed}<p class="problema" role="alert">{t('error.tryAgain')}</p>{/if}
  {#snippet pie()}
    <button class="boton primario" onclick={save}><Ic name="flecha" /><span>{t('next')}</span></button>
  {/snippet}
</Pantalla>
