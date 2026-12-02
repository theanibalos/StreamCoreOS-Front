<script lang="ts">
	import * as Dialog from '$lib/components/ui/dialog';
	import { Button } from '$lib/components/ui/button';
	import { copyToClipboard } from '$lib/utils';
	import { show } from '$lib/core/stores/toast.svelte';
	import { Copy, Check, FileText, CheckCheck } from '@lucide/svelte';

	interface Props {
		open: boolean;
		title: string;
		description?: string;
		text: string;
		isMultiline?: boolean;
		onclose?: () => void;
	}

	let {
		open = $bindable(false),
		title,
		description = 'Puedes copiar este texto manualmente (Ctrl+C / Cmd+C) o usar el botón:',
		text,
		isMultiline = false,
		onclose
	}: Props = $props();

	let copied = $state(false);
	let inputRef = $state<HTMLInputElement | HTMLTextAreaElement | null>(null);

	async function handleCopy() {
		const ok = await copyToClipboard(text);
		copied = true;
		if (ok) {
			show('Copiado al portapapeles', 'success');
		} else {
			show('Texto seleccionado para copiar con Ctrl+C', 'info');
		}
		if (inputRef) {
			inputRef.select();
		}
		setTimeout(() => {
			copied = false;
		}, 2000);
	}

	function handleSelectAll() {
		if (inputRef) {
			inputRef.focus();
			inputRef.select();
			show('Texto seleccionado (Ctrl+C / Cmd+C)', 'info');
		}
	}

	function handleOpenChange(isOpen: boolean) {
		open = isOpen;
		if (!isOpen && onclose) {
			onclose();
		}
		if (isOpen) {
			setTimeout(() => {
				if (inputRef) {
					inputRef.focus();
					inputRef.select();
				}
			}, 100);
		}
	}
</script>

<Dialog.Root {open} onOpenChange={handleOpenChange}>
	<Dialog.Content class={isMultiline ? "max-w-2xl max-h-[85vh] flex flex-col" : "max-w-lg"}>
		<Dialog.Header>
			<Dialog.Title class="flex items-center gap-2 text-base font-bold">
				<FileText class="w-4 h-4 text-primary" />
				{title}
			</Dialog.Title>
			{#if description}
				<Dialog.Description class="text-xs text-muted-foreground">
					{description}
				</Dialog.Description>
			{/if}
		</Dialog.Header>

		<div class="py-2 flex-1 min-h-0 flex flex-col">
			{#if isMultiline}
				<textarea
					bind:this={inputRef}
					readonly
					rows={14}
					class="w-full h-full min-h-[260px] max-h-[50vh] p-3 text-xs font-mono rounded-md border bg-muted/60 text-foreground resize-y outline-none focus:ring-1 focus:ring-primary/40 select-all"
					value={text}
					onclick={(e) => (e.currentTarget as HTMLTextAreaElement).select()}
				></textarea>
			{:else}
				<input
					bind:this={inputRef}
					readonly
					type="text"
					class="w-full px-3 py-2 text-xs font-mono rounded-md border bg-muted/60 text-foreground outline-none focus:ring-1 focus:ring-primary/40 select-all"
					value={text}
					onclick={(e) => (e.currentTarget as HTMLInputElement).select()}
				/>
			{/if}
			<p class="text-[11px] text-muted-foreground mt-2 flex items-center justify-between">
				<span>💡 Si el navegador bloquea el portapapeles, selecciona y pulsa <kbd class="px-1 py-0.5 rounded bg-muted border font-mono">Ctrl+C</kbd> / <kbd class="px-1 py-0.5 rounded bg-muted border font-mono">Cmd+C</kbd>.</span>
				{#if isMultiline}
					<span class="font-mono">{text.length} caracteres</span>
				{/if}
			</p>
		</div>

		<Dialog.Footer class="gap-2 sm:gap-0 pt-2 border-t">
			<Button variant="outline" size="sm" onclick={handleSelectAll}>
				<CheckCheck class="w-3.5 h-3.5 mr-1.5" /> Seleccionar todo
			</Button>
			<div class="flex items-center gap-2">
				<Button variant="ghost" size="sm" onclick={() => handleOpenChange(false)}>
					Cerrar
				</Button>
				<Button size="sm" onclick={handleCopy}>
					{#if copied}
						<Check class="w-3.5 h-3.5 mr-1.5 text-green-500" /> ¡Copiado!
					{:else}
						<Copy class="w-3.5 h-3.5 mr-1.5" /> Copiar al portapapeles
					{/if}
				</Button>
			</div>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
