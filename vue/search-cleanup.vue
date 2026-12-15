<script setup>
import { ref, watch } from 'vue'

const query = ref('')
const results = ref([])

// 監聽輸入框的關鍵字
watch(query, async (newQuery) => {
	if (!newQuery) return

	// 原始寫法：直接發送請求，同樣會因為 API 回傳速度不一導致 Race Condition
	const response = await fetch(`/api/logs?search=${newQuery}`)
	results.value = await response.json()
})

watch(query, async (newQuery, oldQuery, onCleanup) => {
	if (!newQuery) return
	if (onCleanup) {
		onCleanup()
	}
	const controller = new AbortController()
	const response = await fetch(`/api/logs?search=${newQuery}`, { signal: controller.signal })
	results.value = await response.json()

	return () => {
		controller.abort()
	}
})
</script>

<template>
	<div class="search-container">
		<input v-model="query" placeholder="請輸入關鍵字搜尋日誌..." />
	</div>
</template>
