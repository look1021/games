import type { Core, DrawnCard } from '../core';
import type { Engine } from './engine';

export type SceneId = 'cutscene' | 'hub' | 'cards' | 'tree' | 'ending';
export type ToastKind = 'info' | 'ok' | 'warn';

export interface DrawModal {
  kind: 'draw';
  cards: DrawnCard[];
  cost: number;
  refund: number;
  emergency: boolean;
}

export interface CardModal {
  kind: 'card';
  cardId: string;
}

export interface NodeModal {
  kind: 'node';
  nodeId: string;
}

export type ModalState = DrawModal | CardModal | NodeModal;

export interface Scene {
  render(engine: Engine, app: AppApi, t: number): void;
}

/** 场景与弹窗可用的应用能力（由 Game 实现） */
export interface AppApi {
  readonly core: Core;
  readonly modal: ModalState | null;
  readonly sceneId: SceneId;
  save(): void;
  toast(message: string, kind?: ToastKind): void;
  go(scene: SceneId): void;
  draw(count: number): void;
  emergencyDraw(): void;
  closeModal(): void;
  openCardModal(cardId: string): void;
  openNodeModal(nodeId: string): void;
  mergeCard(cardId: string, level: number): void;
  dismantleCard(cardId: string, level: number): void;
  unlockNode(nodeId: string): void;
}
