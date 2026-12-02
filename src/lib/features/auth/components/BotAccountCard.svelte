<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { get, post } from '$lib/core/api/client';
	import { copyToClipboard } from '$lib/utils';
	import { show } from '$lib/core/stores/toast.svelte';
	import type { BotStatusResponse, BotStatusData, BotLoginResponse, BotLoginData } from '$lib/types/api';
	import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Badge } from '$lib/components/ui/badge';
	import CopyTextModal from '$lib/features/overlays/components/CopyTextModal.svelte';
	import {
		Bot,
		BotOff,
		CheckCircle2,
		AlertTriangle,
		ExternalLink,
		Copy,
		RefreshCw,
		LogOut,
		KeyRound,
		ShieldAlert
	} from '@lucide/svelte';

	let loading = $state(true);
	let error = $state<string | null>(null);
	let botStatus = $state<BotStatusData | null>(null);
	let submitting = $state(false);

	// Device Flow state
	let deviceFlow = $state<{ url: string; code: string; expiresIn: number } | null>(null);
	let secondsLeft = $state(0);
	let pollInterval: ReturnType<typeof setInterval> | null = null;
	let countdownInterval: ReturnType<typeof setInterval> | null = null;

	// Copy modal
	let showCopyModal = $state(false);
	let copyCodeText = $state('');

	async function loadStatus() {
		loading = true;
		error = null;
		try {
			const res = await get<BotStatusResponse>('/bot/status');
			if (res.success && res.data) {
				botStatus = res.data;
				if (botStatus.connected && botStatus.ready && deviceFlow) {
					stopPolling();
					deviceFlow = null;
					show('¡Cuenta de bot conectada con éxito!', 'success');
				}
			} else {
				error = res.error ?? 'No se pudo obtener el estado del bot';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	function startPolling() {
		stopPolling();
		pollInterval = setInterval(async () => {
			try {
				const res = await get<BotStatusResponse>('/bot/status');
				if (res.success && res.data) {
					botStatus = res.data;
					if (botStatus.connected && botStatus.ready) {
						stopPolling();
						deviceFlow = null;
						show('¡Cuenta de bot conectada con éxito!', 'success');
					}
				}
			} catch {}
		}, 2500);

		countdownInterval = setInterval(() => {
			if (secondsLeft > 0) {
				secondsLeft--;
			} else {
				stopPolling();
				deviceFlow = null;
				show('El código de autorización ha expirado.', 'error');
			}
		}, 1000);
	}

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

	async function startLogin() {
		submitting = true;
		error = null;
		try {
			const res = await post<BotLoginResponse>('/bot/login', {});
			if (res.success && res.data) {
				if (res.data.mode === 'auth_code') {
					window.location.href = res.data.url;
				} else if (res.data.mode === 'device') {
					deviceFlow = {
						url: res.data.url || 'https://www.twitch.tv/activate',
						code: res.data.code || '',
						expiresIn: res.data.expires_in || 1800
					};
					secondsLeft = deviceFlow.expiresIn;
					copyCodeText = deviceFlow.code;
					startPolling();

					// Detached tab for authorization
					const opened = window.open(deviceFlow.url, '_blank', 'noopener,noreferrer');
					if (!opened) {
						show('Ventana emergente bloqueada. Haz clic en el enlace para abrir Twitch.', 'info');
					}
				}
			} else {
				error = res.error ?? 'No se pudo iniciar la autorización del bot';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			submitting = false;
		}
	}

	async function cancelLogin() {
		submitting = true;
		try {
			await post('/bot/cancel', {});
			stopPolling();
			deviceFlow = null;
			show('Autorización del bot cancelada', 'info');
			await loadStatus();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			submitting = false;
		}
	}

	async function logoutBot() {
		if (!confirm('¿Desconectar la cuenta del bot? Las respuestas del chat volverán a enviarse desde tu cuenta de streamer.')) {
			return;
		}
		submitting = true;
		try {
			await post('/bot/logout', {});
			show('Cuenta de bot desconectada', 'info');
			await loadStatus();
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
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

	onMount(loadStatus);
	onDestroy(stopPolling);
</script>

<Card class="w-full">
	<CardHeader class="border-b pb-4">
		<div class="flex items-center justify-between">
			<div class="flex items-center gap-2">
				<Bot class="w-5 h-5 text-primary" />
				<CardTitle class="text-lg font-bold uppercase tracking-tight">Cuenta de Bot (Twitch)</CardTitle>
			</div>
			<Button variant="outline" size="icon" onclick={loadStatus} disabled={loading || submitting}>
				<RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" />
			</Button>
		</div>
		<CardDescription>
			Conecta una segunda cuenta de Twitch para enviar comandos, temporizadores y respuestas de IA con su propio nombre en el chat.
		</CardDescription>
	</CardHeader>

	<CardContent class="p-6 flex flex-col gap-4">
		{#if loading && !botStatus}
			<div class="flex items-center justify-center py-10 text-muted-foreground italic">
				Comprobando estado del bot…
			</div>
		{:else if error}
			<div class="p-3 text-sm text-destructive bg-destructive/10 rounded-md border border-destructive/20 flex items-center justify-between">
				<span>{error}</span>
				<Button variant="ghost" size="sm" onclick={loadStatus}>Reintentar</Button>
			</div>
		{/if}

		{#if botStatus}
			{#if botStatus.connected && botStatus.ready && botStatus.user}
				<!-- Conectado -->
				<div class="flex flex-col gap-4">
					<div class="flex items-center justify-between p-4 rounded-xl bg-green-500/10 border border-green-500/20">
						<div class="flex items-center gap-3">
							<div class="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center text-green-500 font-bold">
								<CheckCircle2 class="w-6 h-6" />
							</div>
							<div>
								<div class="flex items-center gap-2">
									<p class="font-bold text-foreground">@{botStatus.user.login}</p>
									<Badge class="bg-green-600 text-white text-[10px] uppercase font-bold tracking-wider">Activo</Badge>
								</div>
								<p class="text-xs text-muted-foreground mt-0.5">
									Nombre visible: {botStatus.user.name} (ID: {botStatus.user.id})
								</p>
							</div>
						</div>
						<Button
							variant="outline"
							size="sm"
							class="text-destructive hover:bg-destructive/10 border-destructive/30"
							onclick={logoutBot}
							disabled={submitting}
						>
							<LogOut class="w-3.5 h-3.5 mr-1.5" />
							Desconectar
						</Button>
					</div>

					<div class="text-xs text-muted-foreground bg-muted/40 p-3 rounded-lg flex items-start gap-2 border">
						<KeyRound class="w-4 h-4 text-primary shrink-0 mt-0.5" />
						<span>
							Los comandos de chat, temporizadores y respuestas de IA se están enviando con la identidad de <strong>@{botStatus.user.login}</strong>.
						</span>
					</div>
				</div>

			{:else if deviceFlow}
				<!-- Flujo de autorización por código de dispositivo en progreso -->
				<div class="flex flex-col gap-4 p-5 rounded-xl border border-primary/40 bg-primary/5 animate-in fade-in duration-200">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-2">
							<RefreshCw class="w-4 h-4 text-primary animate-spin" />
							<span class="text-sm font-bold uppercase tracking-wider text-primary">Vinculando Cuenta Bot</span>
						</div>
						<Badge variant="outline" class="font-mono text-xs">Expira en {formatTime(secondsLeft)}</Badge>
					</div>

					<div class="flex flex-col gap-3 py-2">
						<p class="text-sm text-foreground">
							<strong>Paso 1:</strong> Inicia sesión en Twitch con la <strong>cuenta que será el bot</strong> y abre:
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
							<strong>Paso 2:</strong> Escribe o pega este código de autorización:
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

					<div class="flex items-center justify-between pt-2 border-t">
						<span class="text-xs text-muted-foreground flex items-center gap-1.5">
							<RefreshCw class="w-3 h-3 animate-spin" /> Esperando confirmación en Twitch…
						</span>
						<Button variant="ghost" size="sm" onclick={cancelLogin} disabled={submitting}>
							Cancelar
						</Button>
					</div>
				</div>

			{:else}
				<!-- Sin Bot Conectado -->
				<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-dashed bg-muted/20">
					<div class="flex items-start gap-3">
						<div class="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground shrink-0 mt-0.5">
							<BotOff class="w-5 h-5" />
						</div>
						<div>
							<p class="font-bold text-sm">Sin cuenta de bot vinculada</p>
							<p class="text-xs text-muted-foreground mt-0.5">
								Actualmente las respuestas de chat se envían desde tu cuenta de streamer. Conecta una cuenta secundaria de Twitch para que responda como bot.
							</p>
						</div>
					</div>

					<Button
						onclick={startLogin}
						disabled={submitting || loading}
						class="w-full sm:w-auto shrink-0 bg-[#9146ff] hover:bg-[#9146ff]/90 text-white font-semibold"
					>
						<Bot class="w-4 h-4 mr-2" />
						Conectar Cuenta Bot
					</Button>
				</div>
			{/if}

			{#if botStatus.lifecycle_error}
				<div class="text-xs text-destructive bg-destructive/10 border border-destructive/20 p-2.5 rounded-lg flex items-center gap-2">
					<AlertTriangle class="w-4 h-4 shrink-0" />
					<span>{botStatus.lifecycle_error}</span>
				</div>
			{/if}
		{/if}
	</CardContent>
</Card>

<CopyTextModal
	bind:open={showCopyModal}
	title="Código de Autorización del Bot"
	description="Copia este código y pégalo en twitch.tv/activate con la cuenta de tu bot:"
	text={copyCodeText}
/>
