<script lang="ts">
	import { onDestroy } from 'svelte';
	import { post } from '$lib/core/api/client';
	import { copyToClipboard } from '$lib/utils';
	import { show } from '$lib/core/stores/toast.svelte';
	import { startTwitchAuth, checkAuth, auth } from '$lib/core/stores/auth.svelte';
	import type { DeviceLoginResponse } from '$lib/types/api';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '$lib/components/ui/card';
	import CopyTextModal from '$lib/features/overlays/components/CopyTextModal.svelte';
	import { ExternalLink, Copy, RefreshCw, AlertTriangle, KeyRound, Sparkles } from '@lucide/svelte';

	let { error = null }: { error?: string | null } = $props();

	let submitting = $state(false);
	let deviceFlow = $state<{ url: string; code: string; expiresIn: number } | null>(null);
	let secondsLeft = $state(0);
	let pollInterval: ReturnType<typeof setInterval> | null = null;
	let countdownInterval: ReturnType<typeof setInterval> | null = null;
	let localError = $state<string | null>(null);

	// Copy modal
	let showCopyModal = $state(false);
	let copyCodeText = $state('');

	function stopPolling() {
		if (pollInterval) {
			clearInterval(pollInterval);
			pollInterval = null;
		}
		if (countdownInterval) {
			clearInterval(countdownInterval);
			countdownInterval = null;
		}
	}

	function startPolling() {
		stopPolling();
		pollInterval = setInterval(async () => {
			await checkAuth({ silent: true });
			if (auth.isAuthenticated) {
				stopPolling();
				deviceFlow = null;
				show('¡Inicio de sesión exitoso!', 'success');
			}
		}, 2000);

		countdownInterval = setInterval(() => {
			if (secondsLeft > 0) {
				secondsLeft--;
			} else {
				stopPolling();
				deviceFlow = null;
				localError = 'El código de activación ha expirado. Por favor, genera uno nuevo.';
			}
		}, 1000);
	}

	async function startDeviceLogin() {
		submitting = true;
		localError = null;
		try {
			const res = await post<DeviceLoginResponse>('/login', {});
			if (res.success && res.data) {
				if (res.data.mode === 'authorization_code') {
					window.location.href = res.data.url;
					return;
				}
				deviceFlow = {
					url: res.data.url || 'https://www.twitch.tv/activate',
					code: res.data.code || '',
					expiresIn: res.data.expires_in || 600
				};
				secondsLeft = deviceFlow.expiresIn;
				copyCodeText = deviceFlow.code;
				startPolling();

				// Intentar abrir la pestaña de activación
				const opened = window.open(deviceFlow.url, '_blank', 'noopener,noreferrer');
				if (!opened) {
					show('Ventana emergente bloqueada. Haz clic en el enlace para abrir Twitch.', 'info');
				}
			} else {
				localError = res.error ?? 'No se pudo iniciar la conexión por código de dispositivo.';
			}
		} catch (e) {
			localError = e instanceof Error ? e.message : String(e);
		} finally {
			submitting = false;
		}
	}

	async function cancelDeviceLogin() {
		submitting = true;
		try {
			await post('/auth/cancel', {});
			stopPolling();
			deviceFlow = null;
			show('Inicio de sesión cancelado', 'info');
		} catch (e) {
			localError = e instanceof Error ? e.message : String(e);
		} finally {
			submitting = false;
		}
	}

	async function handleCopyCode() {
		if (!deviceFlow?.code) return;
		const ok = await copyToClipboard(deviceFlow.code);
		if (ok) {
			show('Código copiado al portapapeles', 'success');
		} else {
			showCopyModal = true;
		}
	}

	function formatTime(sec: number): string {
		const m = Math.floor(sec / 60);
		const s = sec % 60;
		return `${m}:${s < 10 ? '0' : ''}${s}`;
	}

	onDestroy(stopPolling);
</script>

<div class="flex flex-1 items-center justify-center bg-background p-4 min-h-screen">
	<Card class="w-full max-w-md shadow-2xl border-primary/20 bg-card">
		<CardHeader class="text-center pb-2">
			<div class="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4 ring-8 ring-primary/5">
				<span class="text-2xl">⚡</span>
			</div>
			<CardTitle class="text-3xl font-extrabold text-primary mb-1">StreamCoreOS</CardTitle>
			<CardDescription class="text-sm">Sistema operativo modular y autónomo para streamers</CardDescription>
		</CardHeader>
		
		<CardContent class="flex flex-col gap-5 pt-4">
			{#if error || auth.error || localError}
				<div class="rounded-lg bg-destructive/10 p-3.5 text-xs text-destructive border border-destructive/20 flex gap-3 items-start animate-in fade-in">
					<AlertTriangle class="w-4 h-4 shrink-0 mt-0.5" />
					<div class="flex-1 font-medium">{error || auth.error || localError}</div>
				</div>
			{/if}

			{#if deviceFlow}
				<!-- Flujo Device Code Flow activo -->
				<div class="flex flex-col gap-4 p-5 rounded-xl border border-primary/40 bg-primary/5 animate-in fade-in duration-200">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-2">
							<RefreshCw class="w-4 h-4 text-primary animate-spin" />
							<span class="text-sm font-bold uppercase tracking-wider text-primary">Autorización Twitch</span>
						</div>
						<Badge variant="outline" class="font-mono text-xs">Expira en {formatTime(secondsLeft)}</Badge>
					</div>

					<div class="flex flex-col gap-3 py-2">
						<p class="text-sm text-foreground">
							<strong>Paso 1:</strong> Abre este enlace en tu navegador o móvil:
						</p>
						<a
							href={deviceFlow.url}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex items-center gap-2 text-sm font-semibold text-primary underline hover:text-primary/80"
						>
							{deviceFlow.url}
							<ExternalLink class="w-4 h-4" />
						</a>

						<p class="text-sm text-foreground mt-2">
							<strong>Paso 2:</strong> Introduce este código de 8 dígitos:
						</p>

						<div class="flex items-center gap-2">
							<div class="p-3 bg-background border-2 border-primary/50 rounded-lg font-mono text-2xl font-black tracking-widest text-primary text-center flex-1 shadow-inner select-all">
								{deviceFlow.code}
							</div>
							<Button variant="outline" size="icon" class="h-12 w-12 shrink-0" onclick={handleCopyCode} title="Copiar código">
								<Copy class="w-5 h-5" />
							</Button>
						</div>
					</div>

					<div class="flex items-center justify-between pt-2 border-t border-primary/20">
						<span class="text-xs text-muted-foreground flex items-center gap-1.5">
							<RefreshCw class="w-3 h-3 animate-spin" /> Esperando confirmación…
						</span>
						<Button variant="ghost" size="sm" onclick={cancelDeviceLogin} disabled={submitting}>
							Cancelar
						</Button>
					</div>
				</div>
			{:else}
				<!-- Estado inicial sin flujo activo -->
				<p class="text-sm text-muted-foreground text-center px-2">
					Inicia sesión con tu cuenta de Twitch mediante <strong>código de dispositivo</strong> (ideal para VPS, Docker o red local sin necesidad de configurar URLs de redirección).
				</p>

				<Button 
					onclick={startDeviceLogin} 
					disabled={submitting}
					class="w-full bg-[#9146ff] hover:bg-[#772ce8] text-white h-12 font-bold shadow-md transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 text-base"
				>
					{#if submitting}
						<RefreshCw class="w-4 h-4 animate-spin" />
						<span>Generando código…</span>
					{:else}
						<KeyRound class="w-5 h-5" />
						<span>Iniciar con Código de Dispositivo</span>
					{/if}
				</Button>

				<div class="relative my-1">
					<div class="absolute inset-0 flex items-center">
						<span class="w-full border-t"></span>
					</div>
					<div class="relative flex justify-center text-[10px] uppercase">
						<span class="bg-card px-2 text-muted-foreground">O si estás en localhost</span>
					</div>
				</div>

				<Button
					variant="outline"
					onclick={startTwitchAuth}
					disabled={submitting}
					class="w-full text-xs text-muted-foreground hover:text-foreground"
				>
					Redirección OAuth tradicional
				</Button>

				<div class="text-[10px] text-center text-muted-foreground/60 px-6">
					StreamCoreOS nunca almacena tu contraseña. La autorización se realiza directamente en los servidores de Twitch.
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

<CopyTextModal
	bind:open={showCopyModal}
	title="Código de Activación de Twitch"
	description="Copia este código y pégalo en twitch.tv/activate:"
	text={copyCodeText}
/>
