<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const { locale } = useLocale()
useHead({ htmlAttrs: { lang: computed(() => locale.value === 'pt' ? 'pt-BR' : 'en') } })
</script>
