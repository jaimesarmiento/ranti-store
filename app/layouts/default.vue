<template>
  <div class="min-h-screen flex flex-col bg-default">
    <a
      href="#contenido"
      class="skip-link"
    >Saltar al contenido</a>

    <LayoutAppTopBar />
    <LayoutAppHeader />

    <main
      id="contenido"
      tabindex="-1"
      class="flex-1 outline-none"
    >
      <slot />
    </main>

    <LayoutAppFooter />
    <CompareBar />
    <LayoutWhatsAppButton />
    <LayoutAssistantChat />
  </div>
</template>
