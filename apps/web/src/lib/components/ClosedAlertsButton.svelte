<script lang="ts">
  import { closedAlerts } from '../closed-alerts.svelte.ts';
  import { t } from '../i18n.svelte.ts';
  import { nav } from '../nav.svelte.ts';
  import { pwa } from '../pwa.svelte.ts';

  let failed = $state(false);

  async function change(on: boolean) {
    failed = false;
    await (on ? closedAlerts.turnOn() : closedAlerts.turnOff()).catch(() => (failed = true));
  }
</script>

{#if closedAlerts.state === 'available'}
  <button class="boton secundario" data-testid="closed-alerts-on" onclick={() => change(true)}>{t('closedAlerts.on')}</button>
{:else if closedAlerts.state === 'on'}
  <p class="aclara" data-testid="closed-alerts-active">{t('closedAlerts.active')}</p>
  <button class="enlace" data-testid="closed-alerts-off" onclick={() => change(false)}>{t('closedAlerts.off')}</button>
{:else if closedAlerts.state === 'blocked'}
  <p class="aclara">{t('closedAlerts.blocked')}</p>
{:else if closedAlerts.state === 'unsupported'}
  <p class="aclara">{t(pwa.iphone && !pwa.installed ? 'closedAlerts.iphone' : 'closedAlerts.unsupported')}</p>
  {#if pwa.iphone && !pwa.installed}<button class="boton secundario" onclick={() => nav.go('installIphone')}>{t('settings.installIphone')}</button>{/if}
{/if}
{#if failed}<p class="problema" role="alert">{t('closedAlerts.failed')}</p>{/if}
