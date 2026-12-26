<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../i18n.svelte.ts';
  import { nav } from '../nav.svelte.ts';
  import { session } from '../session.svelte.ts';

  /** On a voting day, for whoever looks after the system: the backups of a server without a bucket go when it goes. */
  let pending = $state(false);

  onMount(async () => {
    if (!session.allows('security.manage')) return;
    // Only a reminder: if it cannot be asked, the screen it is on works the same.
    pending = await session.api<{ pending?: boolean }>('/backups').then((answer) => answer.pending === true, () => false);
  });
</script>

{#if pending}
  <button class="tarjeta alerta" data-testid="backup-notice" onclick={() => nav.go('backups')}>
    <strong>{t('backups.today')}</strong>
    <span>{t('backups.today.text')}</span>
  </button>
{/if}
