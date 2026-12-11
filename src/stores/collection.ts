import { defineStore } from 'pinia'
import { computed } from 'vue'
import { cards } from '@/data/cards'
import { skills } from '@/data/skills'
import type { Card, Skill } from '@/types/game'
import { useProgressStore } from './progress'

export const useCollectionStore = defineStore('collection', () => {
  const progressStore = useProgressStore()

  const ownedCards = computed<Card[]>(() =>
    cards.filter(card => progressStore.progress.completedPoems.includes(card.poemId)),
  )

  const ownedCount = computed(() => ownedCards.value.length)
  const totalCount = computed(() => cards.length)

  function isOwned(cardId: string): boolean {
    return ownedCards.value.some(card => card.id === cardId)
  }

  function skillOfCard(cardId: string): Skill | null {
    const card = cards.find(item => item.id === cardId)
    if (!card) return null
    return skills.find(item => item.id === card.skillId) ?? null
  }

  return {
    ownedCards,
    ownedCount,
    totalCount,
    isOwned,
    skillOfCard,
  }
})
