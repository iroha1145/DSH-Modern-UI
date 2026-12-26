// Derived from deepseek-ai/deepseek-harness (MIT); see package LICENSE.
/** `sidebar` namespace dictionaries for shell controls and global panels. */

/** Simplified Chinese dictionary (the key-set source of truth). */
export const zh = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': '会话',
  'mobile.close': '关闭导航面板',
  'mobile.navigation': '主导航',
  'session.new': '新会话',
  'session.new.label': '新建会话',
  'toggle.open': '打开侧边栏',
  'toggle.collapse': '收起侧边栏',
  'panels.label': '全局面板',
  'panels.more': '更多',
  'panels.unpinTooltip': '从左侧栏取消固定',
  'panels.unpin': '从侧边栏取消固定{name}',
  'version.copied': '版本号复制成功',
  'version.copy': '复制版本号',
  'version.failed': '版本号复制失败',
} satisfies Record<string, string>

/** The sidebar namespace key union. */
export type SidebarKey = keyof typeof zh

/** English dictionary, checked complete against the zh key set. */
export const en = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Sessions',
  'mobile.close': 'Close navigation panel',
  'mobile.navigation': 'Main navigation',
  'session.new': 'New Session',
  'session.new.label': 'New session',
  'toggle.open': 'Open sidebar',
  'toggle.collapse': 'Collapse sidebar',
  'panels.label': 'Global panels',
  'panels.more': 'More',
  'panels.unpinTooltip': 'Unpin from left sidebar',
  'panels.unpin': 'Unpin {name} from sidebar',
  'version.copied': 'Version copied',
  'version.copy': 'Copy version',
  'version.failed': 'Could not copy version',
} satisfies Record<SidebarKey, string>

/** Japanese copy, checked against the English keys. */
export const ja = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'セッション',
  'mobile.close': 'ナビゲーションを閉じる',
  'mobile.navigation': 'メインナビゲーション',
  'session.new': '新規セッション',
  'session.new.label': '新規セッション',
  'toggle.open': 'サイドバーを開く',
  'toggle.collapse': 'サイドバーを折りたたむ',
  'panels.label': 'グローバルパネル',
  'panels.more': 'その他',
  'panels.unpinTooltip': '左サイドバーから固定解除',
  'panels.unpin': '{name}をサイドバーから固定解除',
  'version.copied': 'バージョンをコピーしました',
  'version.copy': 'バージョンをコピー',
  'version.failed': 'バージョンをコピーできませんでした',
} satisfies Record<keyof typeof en, string>

/** Spanish dictionary, checked against the English keys. */
export const es = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Sesiones',
  'mobile.close': 'Cerrar navegación',
  'mobile.navigation': 'Navegación principal',
  'session.new': 'Nueva sesión',
  'session.new.label': 'Nueva sesión',
  'toggle.open': 'Abrir barra lateral',
  'toggle.collapse': 'Contraer barra lateral',
  'panels.label': 'Paneles globales',
  'panels.more': 'Más',
  'panels.unpinTooltip': 'Desanclar de la barra lateral izquierda',
  'panels.unpin': 'Desfijar {name} de la barra lateral',
  'version.copied': 'Versión copiada',
  'version.copy': 'Copiar versión',
  'version.failed': 'No se pudo copiar la versión',
} satisfies Record<keyof typeof en, string>

/** French dictionary, checked against the English keys. */
export const fr = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Sessions',
  'mobile.close': 'Fermer la navigation',
  'mobile.navigation': 'Navigation principale',
  'session.new': 'Nouvelle séance',
  'session.new.label': 'Nouvelle séance',
  'toggle.open': 'Ouvrir la barre latérale',
  'toggle.collapse': 'Réduire la barre latérale',
  'panels.label': 'Panneaux globaux',
  'panels.more': 'Plus',
  'panels.unpinTooltip': "Retirer l'épingle de la barre latérale gauche",
  'panels.unpin': 'Désépingler {name} de la barre latérale',
  'version.copied': 'Version copiée',
  'version.copy': 'Copier la version',
  'version.failed': 'Impossible de copier la version',
} satisfies Record<keyof typeof en, string>

/** German dictionary, checked against the English keys. */
export const de = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Sitzungen',
  'mobile.close': 'Navigation schließen',
  'mobile.navigation': 'Hauptnavigation',
  'session.new': 'Neue Sitzung',
  'session.new.label': 'Neue Sitzung',
  'toggle.open': 'Seitenleiste öffnen',
  'toggle.collapse': 'Seitenleiste einklappen',
  'panels.label': 'Globale Bereiche',
  'panels.more': 'Mehr',
  'panels.unpinTooltip': 'Von der linken Seitenleiste lösen',
  'panels.unpin': '{name} von der Seitenleiste lösen',
  'version.copied': 'Version kopiert',
  'version.copy': 'Version kopieren',
  'version.failed': 'Version konnte nicht kopiert werden',
} satisfies Record<keyof typeof en, string>

/** Russian dictionary, checked against the English keys. */
export const ru = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Сеансы',
  'mobile.close': 'Закрыть навигацию',
  'mobile.navigation': 'Главная навигация',
  'session.new': 'Новая сессия',
  'session.new.label': 'Новая сессия',
  'toggle.open': 'Открыть боковую панель',
  'toggle.collapse': 'Свернуть боковую панель',
  'panels.label': 'Глобальные панели',
  'panels.more': 'Ещё',
  'panels.unpinTooltip': 'Открепить от левой боковой панели',
  'panels.unpin': 'Открепить {name} от боковой панели',
  'version.copied': 'Версия скопирована',
  'version.copy': 'Копировать версию',
  'version.failed': 'Не удалось скопировать версию',
} satisfies Record<keyof typeof en, string>

/** Portuguese dictionary, checked against the English keys. */
export const pt = {
  'brand.name': 'DeepSeek Harness',
  'mobile.sessions': 'Sessões',
  'mobile.close': 'Fechar navegação',
  'mobile.navigation': 'Navegação principal',
  'session.new': 'Nova sessão',
  'session.new.label': 'Nova sessão',
  'toggle.open': 'Abrir barra lateral',
  'toggle.collapse': 'Recolher barra lateral',
  'panels.label': 'Painéis globais',
  'panels.more': 'Mais',
  'panels.unpinTooltip': 'Soltar da barra lateral esquerda',
  'panels.unpin': 'Desafixar {name} da barra lateral',
  'version.copied': 'Versão copiada',
  'version.copy': 'Copiar versão',
  'version.failed': 'Não foi possível copiar a versão',
} satisfies Record<keyof typeof en, string>
