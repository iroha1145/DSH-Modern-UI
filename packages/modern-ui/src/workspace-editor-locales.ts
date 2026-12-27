/** Dictionaries of the Workspace editor (workspace-editor.tsx); shared words such as Save come from the `common` namespace. */

export const zh = {
  title: '编辑工作区',
  name: '工作区名称',
  folders: '文件夹',
  hint: '对这个工作区的所有会话生效。已有会话从下一轮开始使用新的文件夹。',
  main: '主文件夹',
  makeMain: '设为主文件夹',
  remove: '移除“{name}”',
  add: '添加文件夹',
  missing: '找不到',
  'error.missing': '标着“找不到”的文件夹不存在，或者不是文件夹。请移除后再保存。',
  'error.invalid': '有文件夹不存在，或者不是文件夹。请移除后再保存。',
  'error.gone': '这个工作区已经不存在了。',
  'error.failed': '没能保存工作区，请重试。',
} as const

type Dictionary = Record<keyof typeof zh, string>

export const en: Dictionary = {
  title: 'Edit workspace',
  name: 'Workspace name',
  folders: 'Folders',
  hint: 'Applies to every session in this workspace. Existing sessions use the new folders from their next turn.',
  main: 'Main folder',
  makeMain: 'Set as main folder',
  remove: 'Remove “{name}”',
  add: 'Add folder',
  missing: 'Not found',
  'error.missing': 'A folder marked “Not found” is missing or is not a folder. Remove it, then save again.',
  'error.invalid': 'A folder is missing or is not a folder. Remove it, then save again.',
  'error.gone': 'This workspace no longer exists.',
  'error.failed': 'The workspace could not be saved. Try again.',
}

export const ja: Dictionary = {
  title: 'ワークスペースを編集',
  name: 'ワークスペース名',
  folders: 'フォルダー',
  hint: 'このワークスペースのすべてのセッションに適用されます。既存のセッションは次のターンから新しいフォルダーを使います。',
  main: 'メインフォルダー',
  makeMain: 'メインフォルダーにする',
  remove: '「{name}」を削除',
  add: 'フォルダーを追加',
  missing: '見つかりません',
  'error.missing': '「見つかりません」と表示されたフォルダーは存在しないか、フォルダーではありません。削除してから保存してください。',
  'error.invalid': '存在しないか、フォルダーではない項目があります。削除してから保存してください。',
  'error.gone': 'このワークスペースはもう存在しません。',
  'error.failed': 'ワークスペースを保存できませんでした。もう一度お試しください。',
}

export const es: Dictionary = {
  title: 'Editar espacio de trabajo',
  name: 'Nombre del espacio de trabajo',
  folders: 'Carpetas',
  hint: 'Se aplica a todas las sesiones de este espacio de trabajo. Las sesiones existentes usan las carpetas nuevas desde el siguiente turno.',
  main: 'Carpeta principal',
  makeMain: 'Usar como carpeta principal',
  remove: 'Quitar «{name}»',
  add: 'Añadir carpeta',
  missing: 'No encontrada',
  'error.missing': 'Una carpeta marcada como «No encontrada» no existe o no es una carpeta. Quítala y vuelve a guardar.',
  'error.invalid': 'Una carpeta no existe o no es una carpeta. Quítala y vuelve a guardar.',
  'error.gone': 'Este espacio de trabajo ya no existe.',
  'error.failed': 'No se pudo guardar el espacio de trabajo. Inténtalo de nuevo.',
}

export const fr: Dictionary = {
  title: 'Modifier l’espace de travail',
  name: 'Nom de l’espace de travail',
  folders: 'Dossiers',
  hint: 'S’applique à toutes les sessions de cet espace de travail. Les sessions existantes utilisent les nouveaux dossiers dès leur prochain tour.',
  main: 'Dossier principal',
  makeMain: 'Définir comme dossier principal',
  remove: 'Retirer « {name} »',
  add: 'Ajouter un dossier',
  missing: 'Introuvable',
  'error.missing': 'Un dossier marqué « Introuvable » n’existe pas ou n’est pas un dossier. Retirez-le, puis enregistrez de nouveau.',
  'error.invalid': 'Un dossier n’existe pas ou n’est pas un dossier. Retirez-le, puis enregistrez de nouveau.',
  'error.gone': 'Cet espace de travail n’existe plus.',
  'error.failed': 'Impossible d’enregistrer l’espace de travail. Réessayez.',
}

export const de: Dictionary = {
  title: 'Arbeitsbereich bearbeiten',
  name: 'Name des Arbeitsbereichs',
  folders: 'Ordner',
  hint: 'Gilt für alle Sitzungen in diesem Arbeitsbereich. Bestehende Sitzungen verwenden die neuen Ordner ab der nächsten Runde.',
  main: 'Hauptordner',
  makeMain: 'Als Hauptordner festlegen',
  remove: '„{name}“ entfernen',
  add: 'Ordner hinzufügen',
  missing: 'Nicht gefunden',
  'error.missing': 'Ein als „Nicht gefunden“ markierter Ordner fehlt oder ist kein Ordner. Entfernen Sie ihn und speichern Sie erneut.',
  'error.invalid': 'Ein Ordner fehlt oder ist kein Ordner. Entfernen Sie ihn und speichern Sie erneut.',
  'error.gone': 'Dieser Arbeitsbereich existiert nicht mehr.',
  'error.failed': 'Der Arbeitsbereich konnte nicht gespeichert werden. Versuchen Sie es erneut.',
}

export const ru: Dictionary = {
  title: 'Изменить рабочую область',
  name: 'Название рабочей области',
  folders: 'Папки',
  hint: 'Применяется ко всем сеансам этой рабочей области. Существующие сеансы начнут использовать новые папки со следующего хода.',
  main: 'Основная папка',
  makeMain: 'Сделать основной папкой',
  remove: 'Убрать «{name}»',
  add: 'Добавить папку',
  missing: 'Не найдена',
  'error.missing': 'Папка с пометкой «Не найдена» отсутствует или не является папкой. Уберите её и сохраните снова.',
  'error.invalid': 'Одна из папок отсутствует или не является папкой. Уберите её и сохраните снова.',
  'error.gone': 'Этой рабочей области больше нет.',
  'error.failed': 'Не удалось сохранить рабочую область. Повторите попытку.',
}

export const pt: Dictionary = {
  title: 'Editar espaço de trabalho',
  name: 'Nome do espaço de trabalho',
  folders: 'Pastas',
  hint: 'Aplica-se a todas as sessões deste espaço de trabalho. As sessões existentes usam as novas pastas a partir do próximo turno.',
  main: 'Pasta principal',
  makeMain: 'Definir como pasta principal',
  remove: 'Remover “{name}”',
  add: 'Adicionar pasta',
  missing: 'Não encontrada',
  'error.missing': 'Uma pasta marcada como “Não encontrada” não existe ou não é uma pasta. Remova-a e salve novamente.',
  'error.invalid': 'Uma pasta não existe ou não é uma pasta. Remova-a e salve novamente.',
  'error.gone': 'Este espaço de trabalho não existe mais.',
  'error.failed': 'Não foi possível salvar o espaço de trabalho. Tente novamente.',
}
