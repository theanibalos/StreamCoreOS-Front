<script lang="ts">
	import { onMount } from 'svelte';
	import { get, post } from '$lib/core/api/client';
	import { show } from '$lib/core/stores/toast.svelte';
	import { copyToClipboard } from '$lib/utils';
	import type {
		OverlayTokenData,
		OverlayPermission,
		ListOverlayTokensResponse,
		OverlayTokenResponse,
		RevokeOverlayTokenResponse
	} from '$lib/types/api';
	import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Switch } from '$lib/components/ui/switch';
	import CopyTextModal from './CopyTextModal.svelte';
	import {
		KeyRound,
		Plus,
		Trash2,
		RefreshCw,
		Copy,
		ExternalLink,
		ShieldCheck,
		MessageSquare,
		Shield,
		SlidersHorizontal,
		Music,
		Megaphone,
		Tv
	} from '@lucide/svelte';

	interface PermissionDef {
		id: OverlayPermission;
		label: string;
		desc: string;
		badgeClass: string;
		required?: boolean;
	}

	const AVAILABLE_PERMISSIONS: PermissionDef[] = [
		{
			id: 'read',
			label: 'Lectura de Eventos',
			desc: 'Permite al overlay escuchar el feed SSE/WebSocket (alertas, subs, follows, chat).',
			badgeClass: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
			required: true
		},
		{
			id: 'chat.write',
			label: 'Escribir en el Chat',
			desc: 'Permite enviar mensajes o respuestas automáticas al chat de Twitch/YouTube.',
			badgeClass: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 font-bold'
		},
		{
			id: 'moderation',
			label: 'Moderación',
			desc: 'Permite timeout, ban o borrar mensajes desde el overlay / dock OBS.',
			badgeClass: 'bg-orange-500/10 text-orange-500 border-orange-500/20'
		},
		{
			id: 'polls',
			label: 'Encuestas',
			desc: 'Permite crear y consultar encuestas de Twitch.',
			badgeClass: 'bg-purple-500/10 text-purple-500 border-purple-500/20'
		},
		{
			id: 'rewards',
			label: 'Puntos de Canal',
			desc: 'Permite activar o pausar recompensas de canal.',
			badgeClass: 'bg-amber-500/10 text-amber-500 border-amber-500/20'
		},
		{
			id: 'channel.manage',
			label: 'Gestión del Canal',
			desc: 'Permite cambiar título, categoría/juego y etiquetas del stream.',
			badgeClass: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20'
		},
		{
			id: 'ads.manage',
			label: 'Anuncios',
			desc: 'Permite disparar pausas publicitarias (commercials) desde botones de OBS.',
			badgeClass: 'bg-pink-500/10 text-pink-500 border-pink-500/20'
		},
		{
			id: 'shoutouts',
			label: 'Shoutouts',
			desc: 'Permite enviar /shoutouts oficiales a streamers recomendados.',
			badgeClass: 'bg-sky-500/10 text-sky-500 border-sky-500/20'
		},
		{
			id: 'spotify',
			label: 'Spotify',
			desc: 'Permite ver la pista actual y controlar la música.',
			badgeClass: 'bg-green-600/10 text-green-600 border-green-600/20'
		}
	];

	let tokens = $state<OverlayTokenData[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	// Formulario de creación
	let showCreateForm = $state(false);
	let newName = $state('');
	let selectedPerms = $state<Record<OverlayPermission, boolean>>({
		read: true,
		'chat.write': false,
		moderation: false,
		polls: false,
		rewards: false,
		'channel.manage': false,
		'ads.manage': false,
		shoutouts: false,
		spotify: false
	});
	let creating = $state(false);
	let formError = $state<string | null>(null);

	// Modal para visualizar y copiar manualmente (fallback HTTP / red local)
	let textModalOpen = $state(false);
	let textModalTitle = $state('');
	let textModalDesc = $state('');
	let textModalContent = $state('');

	const origin = typeof window !== 'undefined' ? window.location.origin : '';

	function getFeedUrl(tokenStr: string): string {
		return `${origin}/api/overlays/feed?token=${tokenStr}`;
	}

	function tokenSummary(token: string): string {
		if (!token || token.length < 14) return token;
		return `${token.slice(0, 8)}…${token.slice(-6)}`;
	}

	async function loadTokens() {
		loading = true;
		error = null;
		try {
			const res = await get<ListOverlayTokensResponse>('/overlays/tokens');
			if (res.success && res.data) {
				tokens = res.data.tokens ?? [];
			} else {
				error = res.error ?? 'No se pudieron cargar los enlaces de overlays';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	async function createToken() {
		formError = null;
		const name = newName.trim();
		if (!name) {
			formError = 'El nombre del enlace es obligatorio.';
			return;
		}

		const perms: OverlayPermission[] = [];
		for (const [perm, enabled] of Object.entries(selectedPerms)) {
			if (enabled) perms.push(perm as OverlayPermission);
		}
		if (!perms.includes('read')) perms.push('read');

		creating = true;
		try {
			const res = await post<OverlayTokenResponse>('/overlays/tokens', {
				name,
				permissions: perms
			});
			if (res.success && res.data) {
				tokens = [...tokens, res.data];
				show(`Enlace «${name}» creado con éxito`, 'success');
				newName = '';
				selectedPerms = {
					read: true,
					'chat.write': false,
					moderation: false,
					polls: false,
					rewards: false,
					'channel.manage': false,
					'ads.manage': false,
					shoutouts: false,
					spotify: false
				};
				showCreateForm = false;
			} else {
				formError = res.error ?? 'Error al crear el token';
			}
		} catch (e) {
			formError = e instanceof Error ? e.message : String(e);
		} finally {
			creating = false;
		}
	}

	async function rotateToken(tok: OverlayTokenData) {
		if (!confirm(`¿Rotar el token de «${tok.name}»? El enlace anterior dejará de funcionar en OBS hasta que actualices la URL.`)) {
			return;
		}
		try {
			const res = await post<OverlayTokenResponse>('/overlays/tokens/rotate', { id: tok.id });
			if (res.success && res.data) {
				tokens = tokens.map((t) => (t.id === tok.id ? res.data! : t));
				show(`Token de «${tok.name}» rotado con éxito`, 'success');
			} else {
				show(res.error ?? 'Error al rotar token', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		}
	}

	async function revokeToken(tok: OverlayTokenData) {
		if (!confirm(`¿Revocar el enlace «${tok.name}»? Los overlays que lo usen perderán el acceso de inmediato.`)) {
			return;
		}
		try {
			const res = await post<RevokeOverlayTokenResponse>('/overlays/tokens/delete', { id: tok.id });
			if (res.success) {
				tokens = tokens.filter((t) => t.id !== tok.id);
				show(`Enlace «${tok.name}» eliminado`, 'info');
			} else {
				show(res.error ?? 'Error al revocar enlace', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		}
	}

	async function handleCopyFeedUrl(tok: OverlayTokenData) {
		const url = getFeedUrl(tok.token);
		const ok = await copyToClipboard(url);
		if (ok) {
			show(`URL de «${tok.name}» copiada`, 'success');
		} else {
			textModalTitle = `URL de Feed para «${tok.name}»`;
			textModalDesc = 'Pega esta URL en tu overlay o fuente de OBS Studio:';
			textModalContent = url;
			textModalOpen = true;
		}
	}

	async function handleCopyRawToken(tok: OverlayTokenData) {
		const ok = await copyToClipboard(tok.token);
		if (ok) {
			show(`Token de «${tok.name}» copiado`, 'success');
		} else {
			textModalTitle = `Token de «${tok.name}»`;
			textModalDesc = 'Token de acceso seguro:';
			textModalContent = tok.token;
			textModalOpen = true;
		}
	}

	function formatDate(d: string): string {
		try {
			return new Date(d).toLocaleDateString(undefined, {
				year: 'numeric',
				month: 'short',
				day: 'numeric'
			});
		} catch {
			return d;
		}
	}

	onMount(loadTokens);
</script>

<div class="flex flex-col gap-6 w-full">
	<Card>
		<CardHeader class="flex flex-row items-center justify-between border-b pb-4">
			<div>
				<CardTitle class="text-lg font-bold uppercase tracking-tight flex items-center gap-2">
					<KeyRound class="w-5 h-5 text-primary" /> Enlaces y Permisos Granulares
				</CardTitle>
				<CardDescription>
					Crea enlaces independientes con permisos específicos para overlays interactivos (ej. escribir en chat, moderar o cambiar juego).
				</CardDescription>
			</div>

			<div class="flex gap-2">
				<Button variant="outline" size="icon" onclick={loadTokens} disabled={loading}>
					<RefreshCw class="w-4 h-4 {loading ? 'animate-spin' : ''}" />
				</Button>
				<Button onclick={() => (showCreateForm = !showCreateForm)} variant={showCreateForm ? 'secondary' : 'default'}>
					{#if showCreateForm}
						Cancelar
					{:else}
						<Plus class="w-4 h-4 mr-1.5" /> Nuevo Enlace
					{/if}
				</Button>
			</div>
		</CardHeader>

		{#if showCreateForm}
			<CardContent class="bg-muted/30 border-b p-6 flex flex-col gap-5 animate-in slide-in-from-top-2 duration-200">
				<div>
					<h3 class="text-sm font-bold uppercase tracking-wider text-foreground mb-1">
						Crear Enlace Independiente con Permisos
					</h3>
					<p class="text-xs text-muted-foreground">
						Asigna un nombre reconocible y selecciona únicamente las capacidades que este overlay necesitará en vivo.
					</p>
				</div>

				{#if formError}
					<div class="p-3 text-xs text-destructive bg-destructive/10 rounded-md border border-destructive/20 font-medium">
						{formError}
					</div>
				{/if}

				<div class="flex flex-col gap-2 max-w-md">
					<label for="new-token-name" class="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
						Nombre del Overlay / Dock
					</label>
					<Input
						id="new-token-name"
						bind:value={newName}
						placeholder="ej. Ruleta de Chat Interactiva, Dock OBS Moderación"
						class="bg-background"
					/>
				</div>

				<div class="flex flex-col gap-3">
					<span class="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
						Capacidades y Permisos
					</span>

					<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
						{#each AVAILABLE_PERMISSIONS as perm (perm.id)}
							<div
								class="flex items-start gap-3 p-3.5 rounded-lg border bg-background transition-all {selectedPerms[perm.id] ? 'border-primary/50 shadow-sm' : 'border-border opacity-85'}"
							>
								<Switch
									id={`perm-${perm.id}`}
									checked={selectedPerms[perm.id]}
									disabled={perm.required}
									onCheckedChange={(checked) => (selectedPerms[perm.id] = checked)}
									class="mt-0.5"
								/>
								<label for={`perm-${perm.id}`} class="flex-1 min-w-0 flex flex-col gap-1 cursor-pointer">
									<div class="flex items-center gap-2">
										<span class="text-xs font-bold text-foreground">{perm.label}</span>
										<code class="text-[9px] px-1 py-0.5 rounded bg-muted font-mono">{perm.id}</code>
									</div>
									<p class="text-[11px] text-muted-foreground leading-snug">{perm.desc}</p>
								</label>
							</div>
						{/each}
					</div>
				</div>

				<div class="flex items-center justify-end gap-3 pt-3 border-t">
					<Button variant="ghost" size="sm" onclick={() => (showCreateForm = false)} disabled={creating}>
						Cancelar
					</Button>
					<Button size="sm" onclick={createToken} disabled={creating} class="font-bold">
						{#if creating}
							<RefreshCw class="w-3.5 h-3.5 mr-1.5 animate-spin" /> Creando…
						{:else}
							<Plus class="w-3.5 h-3.5 mr-1.5" /> Generar Enlace y Token
						{/if}
					</Button>
				</div>
			</CardContent>
		{/if}

		<CardContent class="p-6 flex flex-col gap-4">
			{#if error}
				<div class="p-3 text-xs text-destructive bg-destructive/10 rounded-md border border-destructive/20 font-medium">
					{error}
				</div>
			{/if}

			{#if loading}
				<div class="flex items-center justify-center py-12 text-sm text-muted-foreground italic">
					<RefreshCw class="w-4 h-4 mr-2 animate-spin" /> Cargando enlaces de overlays…
				</div>
			{:else if tokens.length === 0}
				<div class="flex flex-col items-center justify-center py-12 text-center border border-dashed rounded-xl p-8 bg-muted/10">
					<div class="w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
						<KeyRound class="w-6 h-6" />
					</div>
					<h4 class="font-bold text-sm text-foreground">No tienes enlaces independientes creados</h4>
					<p class="text-xs text-muted-foreground max-w-md mt-1 mb-4 leading-relaxed">
						Tus overlays en OBS usan el token global de lectura por defecto. Si deseas que un overlay específico pueda <strong>enviar mensajes al chat</strong>, <strong>moderar</strong> o <strong>controlar música</strong>, crea un enlace independiente con esos permisos.
					</p>
					<Button size="sm" onclick={() => (showCreateForm = true)} class="font-bold">
						<Plus class="w-3.5 h-3.5 mr-1.5" /> Crear Primer Enlace con Permisos
					</Button>
				</div>
			{:else}
				<div class="flex flex-col gap-3">
					{#each tokens as tok (tok.id)}
						<div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl border bg-card hover:border-primary/30 transition-all shadow-sm">
							<div class="flex flex-col gap-2 min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<h4 class="font-bold text-sm text-foreground">{tok.name}</h4>
									<span class="text-[10px] text-muted-foreground font-mono">
										(ID: {tok.id} · Creado: {formatDate(tok.created_at)})
									</span>
								</div>

								<!-- Permisos pills -->
								<div class="flex flex-wrap items-center gap-1.5">
									{#each tok.permissions as p}
										{@const def = AVAILABLE_PERMISSIONS.find((d) => d.id === p)}
										<Badge variant="outline" class="text-[10px] py-0 px-2 font-mono {def?.badgeClass ?? ''}">
											{p === 'read' ? 'Lectura' : p === 'chat.write' ? '💬 Chat' : p}
										</Badge>
									{/each}
								</div>

								<!-- Token info preview -->
								<div class="text-[11px] text-muted-foreground font-mono flex items-center gap-2">
									<span>Token: {tokenSummary(tok.token)}</span>
								</div>
							</div>

							<!-- Acciones del token -->
							<div class="flex flex-wrap items-center gap-2 shrink-0">
								<Button
									variant="default"
									size="sm"
									class="text-xs font-semibold"
									onclick={() => handleCopyFeedUrl(tok)}
									title="Copiar URL completa del feed con este token para OBS"
								>
									<Copy class="w-3.5 h-3.5 mr-1.5" /> Copiar URL OBS
								</Button>

								<Button
									variant="outline"
									size="sm"
									class="text-xs"
									onclick={() => handleCopyRawToken(tok)}
									title="Copiar solo el token"
								>
									<KeyRound class="w-3.5 h-3.5 mr-1.5" /> Token
								</Button>

								<Button
									variant="outline"
									size="sm"
									class="text-xs"
									onclick={() => rotateToken(tok)}
									title="Generar un nuevo token para este enlace"
								>
									<RefreshCw class="w-3.5 h-3.5 mr-1.5" /> Rotar
								</Button>

								<Button
									variant="ghost"
									size="sm"
									class="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
									onclick={() => revokeToken(tok)}
									title="Eliminar este enlace"
								>
									<Trash2 class="w-3.5 h-3.5" />
								</Button>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</div>

<CopyTextModal
	bind:open={textModalOpen}
	title={textModalTitle}
	description={textModalDesc}
	text={textModalContent}
/>
