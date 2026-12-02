<script lang="ts">
	import { onMount } from 'svelte';
	import { get, post } from '$lib/core/api/client';
	import { show } from '$lib/core/stores/toast.svelte';
	import { copyToClipboard } from '$lib/utils';
	import CopyTextModal from './CopyTextModal.svelte';
	import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '$lib/components/ui/card';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Label } from '$lib/components/ui/label';
	import {
		FolderOpen,
		Plus,
		Trash2,
		ExternalLink,
		Copy,
		Check,
		Monitor,
		RefreshCw,
		SlidersHorizontal,
		Bot,
		FileText
	} from '@lucide/svelte';

	interface OverlayItem {
		id: string;
		name: string;
		description: string;
		version: string;
		author: string;
		entry: string;
		url: string;
		has_config: boolean;
		config_url?: string;
		has_preview: boolean;
		preview_url?: string;
		permissions: string[];
		events: string[];
		width: number;
		height: number;
		is_managed: boolean;
		source: string;
	}

	interface GalleryData {
		items: OverlayItem[];
		overlays_dir: string;
		default_dir: string;
		is_default: boolean;
		token: string;
	}

	let loading = $state(true);
	let error = $state<string | null>(null);
	let data = $state<GalleryData | null>(null);
	let copied = $state<string | null>(null);
	let copyingGuide = $state(false);

	// Create overlay modal / form
	let isCreating = $state(false);
	let newName = $state('');
	let newTemplate = $state('alert');
	let creating = $state(false);

	const origin = typeof window !== 'undefined' ? window.location.origin : '';

	async function loadGallery() {
		loading = true;
		error = null;
		try {
			const res = await get<{ success: boolean; data?: GalleryData; error?: string }>('/overlays');
			if (res.success && res.data) {
				data = res.data;
			} else {
				error = res.error ?? 'No se pudo cargar la galería de overlays';
			}
		} catch (e) {
			error = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	}

	async function createOverlay() {
		if (!newName.trim()) return;
		creating = true;
		try {
			const res = await post<{ success: boolean; error?: string }>('/overlays/create', {
				name: newName.trim(),
				template: newTemplate
			});
			if (res.success) {
				show('Overlay creado exitosamente con su AGENT.md', 'success');
				newName = '';
				isCreating = false;
				loadGallery();
			} else {
				show(res.error ?? 'Error al crear overlay', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		} finally {
			creating = false;
		}
	}

	async function deleteOverlay(id: string) {
		if (!confirm(`¿Eliminar overlay "${id}"?`)) return;
		try {
			const res = await post<{ success: boolean; error?: string }>('/overlays/delete', { id });
			if (res.success) {
				show('Overlay eliminado', 'success');
				loadGallery();
			} else {
				show(res.error ?? 'Error al eliminar', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		}
	}

	async function openFolder(id?: string) {
		try {
			await post('/overlays/open', { id: id ?? '' });
		} catch {
			show('No se pudo abrir la carpeta en el explorador de archivos', 'error');
		}
	}

	// Modal para visualizar y copiar manualmente (fallback HTTP / red local)
	let textModalOpen = $state(false);
	let textModalTitle = $state('');
	let textModalDesc = $state('');
	let textModalContent = $state('');
	let textModalMultiline = $state(false);

	function openTextModal(title: string, text: string, multiline = false, desc?: string) {
		textModalTitle = title;
		textModalContent = text;
		textModalMultiline = multiline;
		textModalDesc = desc || (multiline
			? 'Instrucciones técnicas completas de este overlay para pegar en ChatGPT, Claude o Cursor. Puedes copiarlas con el botón o seleccionarlas a mano:'
			: 'Enlace completo para OBS Browser Source. Puedes copiarlo con el botón o seleccionarlo a mano (Ctrl+C / Cmd+C):');
		textModalOpen = true;
	}

	async function copyLink(url: string, id: string, forceModal = false) {
		const fullUrl = `${origin}${url}?token=${data?.token ?? ''}`;
		if (forceModal) {
			openTextModal(`Enlace OBS: ${id}`, fullUrl, false);
			return;
		}
		const ok = await copyToClipboard(fullUrl);
		if (ok) {
			copied = id;
			show('Link para OBS copiado', 'success');
			setTimeout(() => {
				if (copied === id) copied = null;
			}, 2000);
		} else {
			// Si falla o no hay HTTPS/localhost, abre el modal automáticamente
			openTextModal(`Enlace OBS: ${id}`, fullUrl, false);
		}
	}

	async function copyAgentGuide(id = 'mi-overlay', name = 'Mi Overlay', forceModal = false) {
		copyingGuide = true;
		try {
			const res = await get<{ success: boolean; data?: { guide: string } }>(
				`/overlays/guide?id=${encodeURIComponent(id)}&name=${encodeURIComponent(name)}`
			);
			if (res.success && res.data?.guide) {
				const guide = res.data.guide;
				if (forceModal) {
					openTextModal(`Manual AGENT.md: ${name}`, guide, true);
					return;
				}
				const ok = await copyToClipboard(guide);
				if (ok) {
					show('Manual AGENT.md copiado al portapapeles', 'success');
				} else {
					openTextModal(`Manual AGENT.md: ${name}`, guide, true);
				}
			} else {
				show('No se pudo obtener el manual AGENT.md', 'error');
			}
		} catch (e) {
			show(e instanceof Error ? e.message : String(e), 'error');
		} finally {
			copyingGuide = false;
		}
	}

	onMount(loadGallery);
</script>

<div class="flex flex-col gap-6 w-full">
	<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
		<div>
			<h2 class="text-xl font-bold tracking-tight">Plantillas y Overlays Guardados</h2>
			<p class="text-sm text-muted-foreground mt-0.5">
				Overlays independientes servidos directamente por StreamCoreOS, con soporte de paneles de control y guías AGENT.md.
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Button variant="outline" size="sm" onclick={() => copyAgentGuide('mi-overlay', 'Mi Overlay', true)} disabled={copyingGuide} title="Ver o copiar especificación completa AGENT.md para LLMs">
				<Bot class="w-4 h-4 mr-1.5 text-primary" />
				{copyingGuide ? 'Cargando…' : 'Ver Manual AGENT.md (IA)'}
			</Button>
			<Button variant="outline" size="sm" onclick={() => openFolder()} title="Abrir carpeta en el sistema">
				<FolderOpen class="w-4 h-4 mr-1.5" /> Abrir carpeta
			</Button>
			<Button size="sm" onclick={() => (isCreating = !isCreating)}>
				<Plus class="w-4 h-4 mr-1.5" /> Nuevo Overlay
			</Button>
		</div>
	</div>

	{#if isCreating}
		<Card class="border-primary/30 shadow-md">
			<CardHeader class="pb-3">
				<CardTitle class="text-base font-semibold">Crear overlay desde plantilla</CardTitle>
				<CardDescription>
					Genera la estructura en disco con su propio index.html, estilos, código y la guía técnica AGENT.md.
				</CardDescription>
			</CardHeader>
			<CardContent class="flex flex-col gap-4">
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="flex flex-col gap-1.5">
						<Label for="ov-name">Nombre del overlay</Label>
						<Input id="ov-name" bind:value={newName} placeholder="ej.: alertas-stream" class="h-9" />
					</div>
					<div class="flex flex-col gap-1.5">
						<Label for="ov-template">Plantilla base</Label>
						<select
							id="ov-template"
							bind:value={newTemplate}
							class="h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
						>
							<option value="alert">Alert (Alertas con animaciones CSS para subs/follows/raids)</option>
							<option value="interactive">Interactivo con Panel (Overlay + control.html con BroadcastChannel)</option>
							<option value="blank">Blank (Estructura limpia en blanco conectada a eventos)</option>
						</select>
					</div>
				</div>
				<p class="text-xs text-muted-foreground flex items-center gap-1.5">
					<FileText class="w-3.5 h-3.5 text-primary" />
					<span>Incluye archivo <code>AGENT.md</code> para que una IA pueda extender o rediseñar el overlay respetando las reglas de StreamCore.</span>
				</p>
				<div class="flex justify-end gap-2 pt-2">
					<Button variant="ghost" size="sm" onclick={() => (isCreating = false)}>Cancelar</Button>
					<Button size="sm" disabled={creating || !newName.trim()} onclick={createOverlay}>
						{creating ? 'Creando…' : 'Crear overlay'}
					</Button>
				</div>
			</CardContent>
		</Card>
	{/if}

	{#if loading}
		<div class="flex items-center gap-2 text-sm text-muted-foreground py-8">
			<RefreshCw class="w-4 h-4 animate-spin" /> Cargando overlays locales…
		</div>
	{:else if error}
		<div class="flex items-center gap-3 py-4">
			<p class="text-sm text-destructive">{error}</p>
			<Button variant="outline" size="sm" onclick={loadGallery}>Reintentar</Button>
		</div>
	{:else if data && data.items.length === 0}
		<Card class="p-8 text-center text-muted-foreground">
			<p class="text-sm">No hay overlays creados todavía en la carpeta local.</p>
			<p class="text-xs mt-1">Haz clic en «Nuevo Overlay» para generar uno desde la plantilla «alert», «interactive» o «blank».</p>
		</Card>
	{:else if data}
		<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
			{#each data.items as item (item.id)}
				<Card class="flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md transition-shadow">
					<CardHeader class="pb-2">
						<div class="flex items-start justify-between gap-2">
							<CardTitle class="text-base font-bold flex items-center gap-2">
								<Monitor class="w-4 h-4 text-primary" /> {item.name}
							</CardTitle>
							<div class="flex items-center gap-1.5">
								{#if item.has_config}
									<span class="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
										Con Panel
									</span>
								{/if}
								<span class="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
									{item.width}x{item.height}
								</span>
							</div>
						</div>
						<CardDescription class="text-xs line-clamp-2">
							{item.description || 'Overlay local servido por StreamCoreOS.'}
						</CardDescription>
					</CardHeader>
					<CardContent class="pt-2 flex flex-col gap-3">
						<div class="flex items-center justify-between text-xs text-muted-foreground font-mono">
							<span>{item.url}</span>
							<span>v{item.version}</span>
						</div>
						<div class="flex flex-wrap items-center gap-2 pt-2 border-t">
							<Button
								variant="outline"
								size="sm"
								class="flex-1 text-xs h-8"
								onclick={() => copyLink(item.url, item.id)}
								title="Copiar enlace para OBS Browser Source"
							>
								{#if copied === item.id}
									<Check class="w-3.5 h-3.5 mr-1 text-green-500" /> Copiado
								{:else}
									<Copy class="w-3.5 h-3.5 mr-1" /> Link OBS
								{/if}
							</Button>

							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8 text-muted-foreground hover:text-primary"
								onclick={() => copyLink(item.url, item.id, true)}
								title="Ver enlace OBS para copiar a mano"
							>
								<FileText class="w-3.5 h-3.5" />
							</Button>

							{#if item.has_config && item.config_url}
								<a
									href={`${item.config_url}?token=${data.token}`}
									target="_blank"
									rel="noreferrer"
									class="inline-flex items-center gap-1 rounded-md border text-xs h-8 px-2.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 font-medium transition-colors"
									title="Abrir panel de control o configuración del overlay"
								>
									<SlidersHorizontal class="w-3.5 h-3.5 text-primary" />
									<span>Panel</span>
								</a>
							{/if}

							<a
								href={`${item.url}?token=${data.token}`}
								target="_blank"
								rel="noreferrer"
								class="inline-flex items-center justify-center rounded-md border text-xs h-8 px-2.5 hover:bg-muted font-medium transition-colors"
								title="Abrir vista previa en el navegador"
							>
								<ExternalLink class="w-3.5 h-3.5" />
							</a>

							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8 text-muted-foreground hover:text-primary"
								onclick={() => copyAgentGuide(item.id, item.name, true)}
								title="Ver o copiar manual AGENT.md de este overlay para IA"
							>
								<Bot class="w-3.5 h-3.5" />
							</Button>

							<Button
								variant="ghost"
								size="icon"
								class="h-8 w-8 text-destructive hover:bg-destructive/10"
								onclick={() => deleteOverlay(item.id)}
								title="Eliminar overlay"
							>
								<Trash2 class="w-3.5 h-3.5" />
							</Button>
						</div>
					</CardContent>
				</Card>
			{/each}
		</div>
	{/if}

	<CopyTextModal
		bind:open={textModalOpen}
		title={textModalTitle}
		description={textModalDesc}
		text={textModalContent}
		isMultiline={textModalMultiline}
	/>
</div>
