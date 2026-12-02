<script lang="ts">
	import { OverlayFeedToken, OverlayGallery, OverlayTokensManager, OverlayEmotesViewer } from '$lib/features/overlays';
	import { Tabs, TabsContent, TabsList, TabsTrigger } from '$lib/components/ui/tabs';
	import { Layers, Radio, KeyRound, HelpCircle, Smile } from '@lucide/svelte';
</script>

<div class="flex flex-col gap-6 w-full">
	<div>
		<h1 class="text-3xl font-bold tracking-tight">Overlays</h1>
		<p class="text-muted-foreground mt-1">
			Administra tus overlays locales, genera enlaces con permisos para chat/moderación y conecta tus fuentes de OBS.
		</p>
	</div>

	<Tabs value="gallery" class="w-full">
		<TabsList class="grid w-full max-w-2xl grid-cols-4 mb-6">
			<TabsTrigger value="gallery" class="flex items-center gap-2">
				<Layers class="w-4 h-4" /> Plantillas Locales
			</TabsTrigger>
			<TabsTrigger value="tokens" class="flex items-center gap-2">
				<KeyRound class="w-4 h-4" /> Enlaces & Permisos
			</TabsTrigger>
			<TabsTrigger value="emotes" class="flex items-center gap-2">
				<Smile class="w-4 h-4" /> Emotes & 7TV
			</TabsTrigger>
			<TabsTrigger value="feed" class="flex items-center gap-2">
				<Radio class="w-4 h-4" /> Feed Global & IA
			</TabsTrigger>
		</TabsList>

		<TabsContent value="gallery">
			<OverlayGallery />
		</TabsContent>

		<TabsContent value="tokens">
			<OverlayTokensManager />
		</TabsContent>

		<TabsContent value="emotes">
			<OverlayEmotesViewer />
		</TabsContent>

		<TabsContent value="feed" class="space-y-6">
			<OverlayFeedToken />

			<div class="rounded-lg border p-5 space-y-3 text-sm bg-card">
				<h2 class="font-semibold flex items-center gap-2">
					<HelpCircle class="w-4 h-4 text-primary" /> Cómo conectar un overlay externo o generado con IA
				</h2>
				<ol class="list-decimal pl-5 space-y-2 text-muted-foreground">
					<li>Copiá la URL del feed o pulsá <strong class="text-foreground">«Copiar manual para IA»</strong> si querés diseñar el HTML con ayuda de un LLM.</li>
					<li>En tu archivo HTML/JS local, abrí la URL con <code class="font-mono text-foreground">new EventSource(feedUrl)</code> y parseá cada mensaje con <code class="font-mono text-foreground">JSON.parse(event.data)</code>.</li>
					<li>Usá <code class="font-mono text-foreground">type</code> para filtrar el evento (follows, subs, raids, canjes de puntos, chat, etc.). El primer mensaje <code class="font-mono text-foreground">feed.snapshot</code> envía el estado actual.</li>
					<li>Cargá tu archivo HTML local en una fuente de navegador en OBS Studio y usá los botones de prueba para comprobar que reaccione.</li>
				</ol>
				<p class="text-xs text-muted-foreground">
					El token autoriza la lectura del stream de eventos. Podés regenerarlo en cualquier momento si necesitás revocarlo.
				</p>
			</div>
		</TabsContent>
	</Tabs>
</div>
