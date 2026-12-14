import { defineStore } from 'pinia'
import { CARDS } from '@/data/cards'
import type { Card } from '@/types/game'
import { useProgressStore } from './progress'

export interface OwnedCard extends Card {
  owned: boolean
}

export const useCollectionStore = defineStore('collection', {
  getters: {
    ownedCount(): number {
      return useProgressStore().progress.ownedCards.length
    },
    totalCount(): number {
      return CARDS.length
    },
    cards(): OwnedCard[] {
      const owned = useProgressStore().progress.ownedCards
      return CARDS.map((card) => ({ ...card, owned: owned.includes(card.id) }))
    },
  },
})
