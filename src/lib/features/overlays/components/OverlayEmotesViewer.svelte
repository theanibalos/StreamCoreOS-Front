<script lang="ts">
	import { onMount } from 'svelte';
	import { get, post } from '$lib/core/api/client';
	import { show } from '$lib/core/stores/toast.svelte';
	import { copyToClipboard } from '$lib/utils';
	import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Badge } from '$lib/components/ui/badge';
	import { Smile, RefreshCw, Search, Sparkles, Check, Zap, Layers, AlertCircle } from '@lucide/svelte';

	interface MediaImage {
		id?: string;
		name: string;
		url: string;
		static_url?: string;
		provider: string;
		zero_width?: boolean;
	}

	interface MediaCatalog {
		channel_id: string;
		badges: Record<string, MediaImage>;
		emotes: Record<string, MediaImage>;
		warnings: string[];
	}

	interface MediaData {
		catalog: MediaCatalog;
		stats: {
			total: number;
			'7tv': number;
			twitch: number;
			bttv: number;
			ffz: number;
			zero_width: number;
		};
		seventv_status?: {
			connected?: boolean;
			channel?: string;
			emote_set_id?: string;
			last_event?: string;
		};
	}

	interface ApiResponse<T> {
		success: boolean;
		data?: T;
		error?: string;
	}

	let loading = $state(true);
	let refreshing = $state(false);
	let error = $state<string | null>(null);
	let data = $state<MediaData | null>(null);

	let searchQuery = $state('');
	let selectedProvider = $state<'all' | '7tv' | 'twitch' | 'bttv' | 'ffz'>('all');
	let onlyZeroWidth = $state(false);
	let copiedEmote = $state<string | null>(null);

	async function loadCatalog() {
		loading = true;
		error = null;
		try {
			const res = await get<ApiResponse<MediaData>>('/overlays/media');
			if (res.success && res.data) {
				data = res.data;
			} else {
				error = res.error ?? 'No se pudo cargar el catálogo de emotes';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	async function handleRefresh() {
		refreshing = true;
		try {
			const res = await post<ApiResponse<MediaData>>('/overlays/media/refresh', {});
			if (res.success && res.data) {
				data = res.data;
				show('Catálogo de emotes sincronizado con 7TV y Twitch', 'success');
			} else {
				show(res.error ?? 'Error al refrescar catálogo', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		} finally {
			refreshing = false;
		}
	}

	async function copyEmoteCode(name: string) {
		const success = await copyToClipboard(name);
		if (success) {
			copiedEmote = name;
			show(`Emote "${name}" copiado al portapapeles`, 'success');
			setTimeout(() => {
				if (copiedEmote === name) copiedEmote = null;
			}, 2000);
		}
	}

	const emotesList = $derived.by(() => {
		if (!data?.catalog?.emotes) return [];
		return Object.values(data.catalog.emotes);
	});

	const filteredEmotes = $derived.by(() => {
		let list = emotesList;
		const q = searchQuery.trim().toLowerCase();
		if (q) {
			list = list.filter((e) => e.name.toLowerCase().includes(q));
		}
		if (selectedProvider !== 'all') {
			list = list.filter((e) => e.provider === selectedProvider);
		}
		if (onlyZeroWidth) {
			list = list.filter((e) => !!e.zero_width);
		}
		return list.sort((a, b) => a.name.localeCompare(b.name));
	});

	onMount(() => {
		loadCatalog();
	});
</script>

<div class="space-y-6">
	<!-- Panel Superior: Estado de 7TV y Estadísticas -->
	<div class="grid grid-cols-1 md:grid-cols-4 gap-4">
		<Card class="bg-card">
			<CardHeader class="pb-2">
				<CardTitle class="text-sm font-medium text-muted-foreground flex items-center justify-between">
					Total Emotes
					<Smile class="w-4 h-4 text-primary" />
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold">{data?.stats?.total ?? 0}</div>
				<p class="text-xs text-muted-foreground mt-1">Disponibles para chat y overlays</p>
			</CardContent>
		</Card>

		<Card class="bg-card">
			<CardHeader class="pb-2">
				<CardTitle class="text-sm font-medium text-muted-foreground flex items-center justify-between">
					Emotes 7TV
					<Sparkles class="w-4 h-4 text-cyan-400" />
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold text-cyan-400">{data?.stats?.['7tv'] ?? 0}</div>
				<div class="flex items-center gap-1.5 mt-1">
					<span
						class="w-2 h-2 rounded-full {data?.seventv_status?.connected
							? 'bg-emerald-500 animate-pulse'
							: 'bg-muted-foreground'}"
					></span>
					<span class="text-xs text-muted-foreground">
						{data?.seventv_status?.connected ? 'WebSocket EventAPI en vivo' : 'Conexión activa'}
					</span>
				</div>
			</CardContent>
		</Card>

		<Card class="bg-card">
			<CardHeader class="pb-2">
				<CardTitle class="text-sm font-medium text-muted-foreground flex items-center justify-between">
					Twitch Oficiales
					<Zap class="w-4 h-4 text-purple-400" />
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold text-purple-400">{data?.stats?.twitch ?? 0}</div>
				<p class="text-xs text-muted-foreground mt-1">Globales y de suscriptor</p>
			</CardContent>
		</Card>

		<Card class="bg-card">
			<CardHeader class="pb-2">
				<CardTitle class="text-sm font-medium text-muted-foreground flex items-center justify-between">
					Superposición (Zero-Width)
					<Layers class="w-4 h-4 text-amber-400" />
				</CardTitle>
			</CardHeader>
			<CardContent>
				<div class="text-2xl font-bold text-amber-400">{data?.stats?.zero_width ?? 0}</div>
				<p class="text-xs text-muted-foreground mt-1">Se combinan con otros emotes</p>
			</CardContent>
		</Card>
	</div>

	<!-- Barra de Búsqueda, Filtros y Refresco -->
	<Card>
		<CardHeader class="pb-4">
			<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
				<div>
					<CardTitle class="text-lg">Catálogo Consolidado de Emotes</CardTitle>
					<CardDescription>
						Emotes activos en tiempo real para el chat de Twitch/YouTube y los overlays de OBS Studio.
					</CardDescription>
				</div>
				<Button
					variant="outline"
					size="sm"
					class="self-start sm:self-auto gap-2"
					onclick={handleRefresh}
					disabled={loading || refreshing}
				>
					<RefreshCw class="w-4 h-4 {refreshing ? 'animate-spin' : ''}" />
					{refreshing ? 'Sincronizando...' : 'Recargar 7TV / Twitch'}
				</Button>
			</div>
		</CardHeader>

		<CardContent class="space-y-4">
			<div class="flex flex-col sm:flex-row gap-3">
				<!-- Buscador -->
				<div class="relative flex-1">
					<Search class="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
					<Input
						type="text"
						placeholder="Buscar emote por nombre (ej. KEKW, PepeLa, catJAM)..."
						class="pl-9"
						bind:value={searchQuery}
					/>
				</div>

				<!-- Filtros por Proveedor -->
				<div class="flex flex-wrap items-center gap-1.5">
					<Button
						variant={selectedProvider === 'all' ? 'default' : 'outline'}
						size="sm"
						class="text-xs h-9 px-3"
						onclick={() => (selectedProvider = 'all')}
					>
						Todos ({emotesList.length})
					</Button>
					<Button
						variant={selectedProvider === '7tv' ? 'default' : 'outline'}
						size="sm"
						class="text-xs h-9 px-3 {selectedProvider === '7tv' ? 'bg-cyan-600 hover:bg-cyan-500' : ''}"
						onclick={() => (selectedProvider = '7tv')}
					>
						7TV ({data?.stats?.['7tv'] ?? 0})
					</Button>
					<Button
						variant={selectedProvider === 'twitch' ? 'default' : 'outline'}
						size="sm"
						class="text-xs h-9 px-3 {selectedProvider === 'twitch' ? 'bg-purple-600 hover:bg-purple-500' : ''}"
						onclick={() => (selectedProvider = 'twitch')}
					>
						Twitch ({data?.stats?.twitch ?? 0})
					</Button>
					<Button
						variant={selectedProvider === 'bttv' ? 'default' : 'outline'}
						size="sm"
						class="text-xs h-9 px-3 {selectedProvider === 'bttv' ? 'bg-emerald-600 hover:bg-emerald-500' : ''}"
						onclick={() => (selectedProvider = 'bttv')}
					>
						BTTV ({data?.stats?.bttv ?? 0})
					</Button>
					<Button
						variant={selectedProvider === 'ffz' ? 'default' : 'outline'}
						size="sm"
						class="text-xs h-9 px-3 {selectedProvider === 'ffz' ? 'bg-amber-600 hover:bg-amber-500' : ''}"
						onclick={() => (selectedProvider = 'ffz')}
					>
						FFZ ({data?.stats?.ffz ?? 0})
					</Button>
					<Button
						variant={onlyZeroWidth ? 'secondary' : 'ghost'}
						size="sm"
						class="text-xs h-9 px-3 gap-1.5 {onlyZeroWidth ? 'border border-amber-500/50' : ''}"
						onclick={() => (onlyZeroWidth = !onlyZeroWidth)}
					>
						<Layers class="w-3.5 h-3.5" />
						Solo Zero-Width
					</Button>
				</div>
			</div>

			<!-- Warnings / Avisos de Proveedores -->
			{#if data?.catalog?.warnings && data.catalog.warnings.length > 0}
				<div class="rounded-lg bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-200 space-y-1">
					<div class="flex items-center gap-2 font-semibold">
						<AlertCircle class="w-4 h-4 text-amber-400" />
						Avisos de proveedores externos
					</div>
					<ul class="list-disc pl-5 space-y-0.5 text-muted-foreground">
						{#each data.catalog.warnings as warn (warn)}
							<li>{warn}</li>
						{/each}
					</ul>
				</div>
			{/if}

			<!-- Grid de Emotes -->
			{#if loading}
				<div class="flex items-center justify-center py-16 text-muted-foreground">
					<RefreshCw class="w-6 h-6 animate-spin mr-2" />
					Cargando emotes de 7TV, Twitch, BTTV y FFZ...
				</div>
			{:else if error}
				<div class="text-center py-12 text-destructive space-y-3">
					<AlertCircle class="w-8 h-8 mx-auto" />
					<p>{error}</p>
					<Button variant="outline" size="sm" onclick={loadCatalog}>Reintentar</Button>
				</div>
			{:else if filteredEmotes.length === 0}
				<div class="text-center py-16 text-muted-foreground space-y-2">
					<Smile class="w-8 h-8 mx-auto opacity-50" />
					<p class="font-medium">No se encontraron emotes con los filtros seleccionados</p>
					<p class="text-xs">Prueba cambiando la búsqueda o seleccionando otro proveedor.</p>
				</div>
			{:else}
				<div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 pt-2">
					{#each filteredEmotes as emote (emote.name)}
						<button
							type="button"
							class="group relative flex flex-col items-center justify-between p-3 rounded-lg border bg-card hover:bg-accent/40 hover:border-primary/50 transition-all text-center gap-2 focus:outline-none focus:ring-1 focus:ring-primary"
							onclick={() => copyEmoteCode(emote.name)}
							title="Clic para copiar {emote.name} al portapapeles"
						>
							<!-- Badge Zero-Width -->
							{#if emote.zero_width}
								<span
									class="absolute top-1.5 right-1.5 text-[9px] font-mono px-1 py-0.2 rounded bg-amber-500/20 text-amber-400 font-semibold"
									title="Emote de superposición zero-width"
								>
									ZW
								</span>
							{/if}

							<!-- Imagen del Emote -->
							<div class="w-14 h-14 flex items-center justify-center relative">
								<img
									src={emote.url}
									alt={emote.name}
									class="max-w-full max-h-full object-contain transition-transform group-hover:scale-110"
									loading="lazy"
								/>
							</div>

							<!-- Nombre y Proveedor -->
							<div class="w-full space-y-1">
								<span class="block text-xs font-semibold truncate text-foreground group-hover:text-primary">
									{emote.name}
								</span>
								<div class="flex items-center justify-center gap-1">
									<span
										class="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded
										{emote.provider === '7tv'
											? 'bg-cyan-500/10 text-cyan-400'
											: emote.provider === 'twitch'
												? 'bg-purple-500/10 text-purple-400'
												: emote.provider === 'bttv'
													? 'bg-emerald-500/10 text-emerald-400'
													: 'bg-amber-500/10 text-amber-400'}"
									>
										{emote.provider}
									</span>
									{#if copiedEmote === emote.name}
										<Check class="w-3 h-3 text-emerald-400" />
									{/if}
								</div>
							</div>
						</button>
					{/each}
				</div>
			{/if}
		</CardContent>
	</Card>
</div>
