/**
 * 分类右键菜单
 *
 * 用 Zotero 官方 MenuManager API 在分类上挂「合并重复文献」。
 * target: "main/library/collection"
 */

/* global Zotero */

export const MENU_ID = 'smart-import-merge-duplicates';
export const MENU_TARGET = 'main/library/collection';
let registeredID;

/**
 * 注册菜单。
 *
 * @param {object} opts
 * @param {string} opts.pluginID - 插件 ID
 * @param {string} opts.l10nID - Fluent 消息 ID
 * @param {string} opts.icon - 菜单图标 URL
 * @param {(scope: object) => Promise<void>} opts.onActivate - 点击回调
 * @returns {boolean} 是否注册成功
 */
export function registerCollectionMenu({ pluginID, l10nID, icon, onActivate }) {
  if (!Zotero.MenuManager) {
    Zotero.debug('[smartimport] Zotero.MenuManager 不可用，跳过右键菜单');
    return false;
  }

  // MenuManager 的 menuitem 不认 label 属性，只认 l10nID + Fluent。
  // 如果 Fluent 文件没加载，菜单会是空白，所以这里额外兜底设置文字。
  const FALLBACK_LABEL = '合并重复文献…';

  const setupLabel = (elem) => {
    if (!elem) return;
    if (elem.getAttribute('label')) return;
    elem.setAttribute('label', FALLBACK_LABEL);
  };

  registeredID = Zotero.MenuManager.registerMenu({
    menuID: MENU_ID,
    pluginID,
    target: MENU_TARGET,
    menus: [
      {
        menuType: 'menuitem',
        l10nID,
        icon,
        onShowing: (_ev, context) => {
          const scope = scopeFromContext(context);
          setupLabel(context?.menuElem);
          context?.setVisible?.(Boolean(scope));
          context?.setEnabled?.(Boolean(scope));
        },
        onCommand: async (_ev, context) => {
          const scope = scopeFromContext(context);
          if (scope) await onActivate(scope);
        },
      },
    ],
  });

  Zotero.debug('[smartimport] 分类右键菜单已注册');
  return Boolean(registeredID);
}

/** 注销菜单 */
export function unregisterCollectionMenu() {
  try {
    if (registeredID) {
      Zotero.MenuManager.unregisterMenu(registeredID);
      registeredID = null;
    }
  } catch (e) {
    Zotero.logError(`[smartimport] 注销菜单失败: ${e}`);
  }
}

/** 只把明确选中的个人文库根或同一文库的分类作为扫描范围。 */
function scopeFromContext(context) {
  const rows = context?.collectionTreeRows ?? [context?.collectionTreeRow];
  const first = rows[0];
  if (rows.length === 1 && first?.isLibrary?.() && first.ref?.libraryID === Zotero.Libraries.userLibraryID) {
    return { libraryID: first.ref.libraryID, collections: [], name: '我的文库' };
  }
  if (!first || !rows.every(row => row?.isCollection?.() && row.ref.libraryID === first.ref.libraryID)) return null;
  const collections = rows.map(row => row.ref);
  return { libraryID: first.ref.libraryID, collections, name: collections.map(c => c.name).join('、') };
}
