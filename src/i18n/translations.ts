export type Language = 'en' | 'my';

export interface Translations {
  searchTab: string;
  askTab: string;
  searchPlaceholder: string;
  askPlaceholder: string;
  askButton: string;
  askingButton: string;
  signIn: string;
  signOut: string;
  cloudSyncActive: string;
  offlineMode: string;
  navAll: string;
  navPinned: string;
  navChecklists: string;
  navArchive: string;
  smartActions: string;
  pendingTasks: string;
  pendingTasksPrompt: string;
  recentDigest: string;
  recentDigestPrompt: string;
  tagsHeader: string;
  clear: string;
  appearance: string;
  themeLabel: string;
  layoutLabel: string;
  languageLabel: string;
  layoutGrid: string;
  layoutList: string;
  layoutCompact: string;
  themeObsidian: string;
  themeGraphite: string;
  themePaper: string;
  quickSaveHint: string;
  focusSearchHint: string;
  titlePlaceholder: string;
  notePlaceholder: string;
  listItemPlaceholder: string;
  addItem: string;
  save: string;
  saveWithAI: string;
  pinnedSection: string;
  othersSection: string;
  untitled: string;
  moreItems: (count: number) => string;
  showingTag: (tag: string) => string;
  searchResultsFor: (query: string) => string;
  clearFilter: string;
  emptyArchiveTitle: string;
  emptyArchiveDesc: string;
  emptySearchTitle: string;
  emptySearchDesc: string;
  emptyNotesTitle: string;
  emptyNotesDesc: string;
  offlineBanner: string;
  askReading: string;
  referencedNotes: string;
  followUpPlaceholder: string;
  sendFollowUp: string;
  saveAsNote: string;
  savedAsNote: string;
  aiSummaryLabel: string;
  checklistLabel: string;
  tagsLabel: string;
  addTagPlaceholder: string;
  autoTagSummarize: string;
  extractChecklist: string;
  polishText: string;
  translateToMy: string;
  translateToEn: string;
  done: string;
  optionalDetailsPlaceholder: string;
  writeNotePlaceholder: string;
  syncedLocalNotes: (count: number) => string;
  galaxyNavLabel: string;
  galaxySyncFromNote: string;
  galaxyTitle: string;
  galaxySubtitle: string;
  galaxySignInRequired: string;
  galaxyAdminRestricted: (email: string) => string;
  galaxyTokenMissing: string;
  galaxyTabNodes: string;
  galaxyTabRaw: string;
  galaxyTabMemory: string;
  galaxyAiPlaceholder: string;
  galaxyRunAi: string;
  galaxyRunningAi: string;
  galaxyFromNoteBanner: (count: number) => string;
  galaxyMergeWithAi: string;
  galaxyAppendRaw: string;
  galaxyAddUriPlaceholder: string;
  galaxyAddUriButton: string;
  galaxyCommitPlaceholder: string;
  galaxyResetDraft: string;
  galaxyPublish: string;
  galaxyPublishing: string;
  galaxyPublishedToast: (count: number) => string;
  galaxyRestoreSnapshot: string;
  galaxyEmptyMemory: string;
  galaxyRefreshLive: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    searchTab: 'Search',
    askTab: 'Ask Notes',
    searchPlaceholder: 'Search notes, tags, checklists... ( / )',
    askPlaceholder: 'Ask a question across your notes...',
    askButton: 'Ask',
    askingButton: 'Asking',
    signIn: 'Sign in',
    signOut: 'Sign out',
    cloudSyncActive: 'Cloud sync active',
    offlineMode: 'Offline mode',
    navAll: 'All Notes',
    navPinned: 'Pinned',
    navChecklists: 'Checklists',
    navArchive: 'Archive',
    smartActions: 'Smart Digest',
    pendingTasks: 'Pending Tasks',
    pendingTasksPrompt:
      'List all incomplete tasks and pending action items across my notes, grouped concisely by note.',
    recentDigest: 'Recent Digest',
    recentDigestPrompt:
      'Summarize the key themes, decisions, and takeaways from my recent notes in a concise digest.',
    tagsHeader: 'Tags',
    clear: 'Clear',
    appearance: 'Workspace',
    themeLabel: 'Theme',
    layoutLabel: 'Layout',
    languageLabel: 'Language',
    layoutGrid: 'Masonry',
    layoutList: 'List',
    layoutCompact: 'Compact',
    themeObsidian: 'Obsidian',
    themeGraphite: 'Graphite',
    themePaper: 'Paper',
    quickSaveHint: '⌘ + Enter for instant save',
    focusSearchHint: 'Focus Search',
    titlePlaceholder: 'Title',
    notePlaceholder: 'Take a note...',
    listItemPlaceholder: 'List item...',
    addItem: 'Add item',
    save: 'Save',
    saveWithAI: 'Save with AI',
    pinnedSection: 'Pinned',
    othersSection: 'Others',
    untitled: 'Untitled',
    moreItems: (count) => `+${count} more items`,
    showingTag: (tag) => `Showing notes tagged #${tag}`,
    searchResultsFor: (query) => `Search results for "${query}"`,
    clearFilter: 'Clear filter',
    emptyArchiveTitle: 'Archive is empty',
    emptyArchiveDesc: 'Notes you archive will appear here out of your main workspace.',
    emptySearchTitle: 'No matching notes',
    emptySearchDesc: 'Try another keyword or clear your active filter.',
    emptyNotesTitle: 'No notes yet',
    emptyNotesDesc:
      'Type a title and note above to save instantly, or use Save with AI to auto-tag and organize.',
    offlineBanner: 'You are offline. Edits will sync automatically when reconnected.',
    askReading: 'Reading through your notes...',
    referencedNotes: 'Referenced notes:',
    followUpPlaceholder: 'Ask a follow-up...',
    sendFollowUp: 'Ask',
    saveAsNote: 'Save as Note',
    savedAsNote: 'Saved',
    aiSummaryLabel: 'AI Summary',
    checklistLabel: 'Checklist',
    tagsLabel: 'Tags:',
    addTagPlaceholder: '+ add tag',
    autoTagSummarize: 'Auto-tag & Summarize',
    extractChecklist: 'Extract Checklist',
    polishText: 'Polish',
    translateToMy: 'To Burmese',
    translateToEn: 'To English',
    done: 'Done',
    optionalDetailsPlaceholder: 'Optional note details...',
    writeNotePlaceholder: 'Write your note...',
    syncedLocalNotes: (count) =>
      `Synced ${count} local note${count > 1 ? 's' : ''} to your Google account.`,
    galaxyNavLabel: 'Galaxy Nodes',
    galaxySyncFromNote: 'Sync to servers.txt',
    galaxyTitle: 'Galaxy Tunnel · servers.txt',
    galaxySubtitle: 'Edit VLESS/Trojan nodes directly with AI memory — zero rebuild needed.',
    galaxySignInRequired: 'Sign in with your Google admin account to fetch and update servers.txt.',
    galaxyAdminRestricted: (email) =>
      `Publishing servers.txt is restricted to the admin account (${email}).`,
    galaxyTokenMissing:
      'GITHUB_TOKEN is not set yet in server secrets. You can preview and test AI edits now; add GITHUB_TOKEN to publish live.',
    galaxyTabNodes: 'Nodes',
    galaxyTabRaw: 'Raw servers.txt',
    galaxyTabMemory: 'AI Memory Log',
    galaxyAiPlaceholder:
      'Tell AI Agent what to change (e.g. "Add this node as GT-20", "Remove GT-03", "Fix allowInsecure=0")...',
    galaxyRunAi: 'Run AI Agent',
    galaxyRunningAi: 'Updating...',
    galaxyFromNoteBanner: (count) => `${count} node URI${count > 1 ? 's' : ''} detected in note`,
    galaxyMergeWithAi: 'Merge with AI',
    galaxyAppendRaw: 'Append Lines',
    galaxyAddUriPlaceholder: 'Paste vless:// or trojan:// URI to add...',
    galaxyAddUriButton: 'Add',
    galaxyCommitPlaceholder: 'Commit message (optional)',
    galaxyResetDraft: 'Reset',
    galaxyPublish: 'Publish servers.txt',
    galaxyPublishing: 'Publishing...',
    galaxyPublishedToast: (count) => `Published ${count} nodes to servers.txt and saved to AI Memory.`,
    galaxyRestoreSnapshot: 'Load Snapshot',
    galaxyEmptyMemory:
      'No sync history yet. Every update published from Mononote is remembered here in Firebase.',
    galaxyRefreshLive: 'Refresh Live',
  },
  my: {
    searchTab: 'ရှာရန်',
    askTab: 'Ask Notes',
    searchPlaceholder: 'မှတ်စု၊ Tag နှင့် Checklist များရှာရန်... ( / )',
    askPlaceholder: 'သင့်မှတ်စုများထဲမှ အချက်အလက်ကို မေးမြန်းပါ...',
    askButton: 'မေးမည်',
    askingButton: 'ရှာနေသည်',
    signIn: 'ဝင်ရောက်မည်',
    signOut: 'ထွက်မည်',
    cloudSyncActive: 'Cloud Sync ချိတ်ဆက်ထားသည်',
    offlineMode: 'အော့ဖ်လိုင်း',
    navAll: 'မှတ်စုအားလုံး',
    navPinned: 'Pin ထားသည်များ',
    navChecklists: 'Checklists',
    navArchive: 'သိမ်းဆည်းထားသည်',
    smartActions: 'AI အနှစ်ချုပ်',
    pendingTasks: 'မပြီးသေးသည့် အလုပ်များ',
    pendingTasksPrompt:
      'ကျွန်ုပ်၏ မှတ်စုများနှင့် Checklist များထဲမှ မပြီးသေးသည့် လုပ်ဆောင်ရန်အချက်အားလုံးကို ခေါင်းစဉ်အလိုက် ကျစ်လစ်စွာ စုစည်းဖော်ပြပေးပါ။',
    recentDigest: 'လတ်တလော အနှစ်ချုပ်',
    recentDigestPrompt:
      'လတ်တလော မှတ်စုများထဲမှ အဓိကအချက်အလက်များ၊ ဆုံးဖြတ်ချက်များနှင့် အနှစ်ချုပ်ကို မြန်မာလို ရှင်းလင်းစွာ ဖော်ပြပေးပါ။',
    tagsHeader: 'Tags များ',
    clear: 'ရှင်းမည်',
    appearance: 'အပြင်အဆင်',
    themeLabel: 'အရောင်',
    layoutLabel: 'မြင်ကွင်း',
    languageLabel: 'ဘာသာစကား',
    layoutGrid: 'Masonry',
    layoutList: 'တန်းစီ',
    layoutCompact: 'ကျစ်လစ်',
    themeObsidian: 'Obsidian',
    themeGraphite: 'Graphite',
    themePaper: 'Paper',
    quickSaveHint: '⌘ + Enter ဖြင့် ချက်ချင်းသိမ်းနိုင်သည်',
    focusSearchHint: 'ရှာဖွေရန်',
    titlePlaceholder: 'ခေါင်းစဉ်',
    notePlaceholder: 'မှတ်စုရေးရန်...',
    listItemPlaceholder: 'လုပ်ဆောင်ရန်အချက်...',
    addItem: 'အချက်အသစ်ထည့်',
    save: 'သိမ်းမည်',
    saveWithAI: 'AI ဖြင့်သိမ်း',
    pinnedSection: 'Pin ထားသည်များ',
    othersSection: 'အခြားမှတ်စုများ',
    untitled: 'ခေါင်းစဉ်မဲ့',
    moreItems: (count) => `နောက်ထပ် ${count} ခု`,
    showingTag: (tag) => `#${tag} ပါဝင်သော မှတ်စုများ`,
    searchResultsFor: (query) => `"${query}" ရှာဖွေမှုရလဒ်`,
    clearFilter: 'ပြန်ရှင်းမည်',
    emptyArchiveTitle: 'Archive ထဲတွင် မှတ်စုမရှိသေးပါ',
    emptyArchiveDesc: 'Archive လုပ်ထားသည့် မှတ်စုများ ဤနေရာတွင် ပေါ်လာပါမည်။',
    emptySearchTitle: 'ကိုက်ညီသည့် မှတ်စုမတွေ့ပါ',
    emptySearchDesc: 'အခြားစကားလုံးဖြင့် ထပ်ရှာကြည့်ပါ သို့မဟုတ် Filter ကို ရှင်းလိုက်ပါ။',
    emptyNotesTitle: 'မှတ်စု မရှိသေးပါ',
    emptyNotesDesc:
      'အပေါ်တွင် ခေါင်းစဉ်နှင့် မှတ်စုရိုက်၍ ချက်ချင်းသိမ်းနိုင်သလို AI ဖြင့်သိမ်း ခလုတ်ကိုလည်း သုံးနိုင်ပါသည်။',
    offlineBanner: 'အင်တာနက်ပြတ်နေပါသည်။ ပြန်ချိတ်မိသည်နှင့် အလိုအလျောက် Sync ဖြစ်ပါမည်။',
    askReading: 'မှတ်စုများကို ဖတ်ရှုစစ်ဆေးနေသည်...',
    referencedNotes: 'ကိုးကားထားသည့် မှတ်စုများ:',
    followUpPlaceholder: 'နောက်ဆက်တွဲ မေးခွန်းမေးရန်...',
    sendFollowUp: 'မေးမည်',
    saveAsNote: 'Note အဖြစ်သိမ်း',
    savedAsNote: 'သိမ်းပြီး',
    aiSummaryLabel: 'AI အနှစ်ချုပ်',
    checklistLabel: 'Checklist',
    tagsLabel: 'Tags:',
    addTagPlaceholder: '+ tag ထည့်ရန်',
    autoTagSummarize: 'Auto-tag & အနှစ်ချုပ်',
    extractChecklist: 'Checklist ထုတ်မည်',
    polishText: 'စာချောအောင်ပြင်',
    translateToMy: 'မြန်မာလိုပြန်',
    translateToEn: 'English လိုပြန်',
    done: 'ပြီးပြီ',
    optionalDetailsPlaceholder: 'အသေးစိတ်အချက်အလက် (ထည့်လိုပါက)...',
    writeNotePlaceholder: 'မှတ်စုရေးပါ...',
    syncedLocalNotes: (count) => `Local မှတ်စု ${count} ခုကို Google Account သို့ Sync လုပ်ပြီးပါပြီ။`,
    galaxyNavLabel: 'Galaxy Nodes',
    galaxySyncFromNote: 'servers.txt သို့ပို့မည်',
    galaxyTitle: 'Galaxy Tunnel · servers.txt',
    galaxySubtitle: 'Rebuild မလိုဘဲ VLESS/Trojan node များကို AI Memory ဖြင့် တိုက်ရိုက်ပြင်ဆင်ပါ။',
    galaxySignInRequired:
      'servers.txt ကို ဖတ်ရှု/ပြင်ဆင်ရန် သင့် Google Admin အကောင့်ဖြင့် ဝင်ရောက်ပါ။',
    galaxyAdminRestricted: (email) =>
      `servers.txt ပြင်ဆင်ခွင့်ကို Admin အကောင့် (${email}) တစ်ခုတည်းသာ ခွင့်ပြုထားပါသည်။`,
    galaxyTokenMissing:
      'Server secrets ထဲတွင် GITHUB_TOKEN မထည့်ရသေးပါ။ Preview နှင့် AI Agent ကို စမ်းသုံးနိုင်ပြီး Live Push လုပ်ရန် GITHUB_TOKEN ထည့်ပေးပါ။',
    galaxyTabNodes: 'Nodes စာရင်း',
    galaxyTabRaw: 'Raw servers.txt',
    galaxyTabMemory: 'AI Memory မှတ်တမ်း',
    galaxyAiPlaceholder:
      'AI Agent ကို ခိုင်းစေရန် (ဥပမာ - "ဒီ node ကို GT-20 နာမည်နဲ့ထည့်ပေး", "GT-03 ဖြုတ်ပေး")...',
    galaxyRunAi: 'AI ဖြင့်ပြင်မည်',
    galaxyRunningAi: 'ပြင်နေသည်...',
    galaxyFromNoteBanner: (count) => `Note ထဲမှ Node URI ${count} ခု တွေ့ရှိထားသည်`,
    galaxyMergeWithAi: 'AI ဖြင့်ပေါင်းထည့်',
    galaxyAppendRaw: 'အောက်ဆုံးထည့်',
    galaxyAddUriPlaceholder: 'vless:// သို့မဟုတ် trojan:// link ထည့်ရန်...',
    galaxyAddUriButton: 'ထည့်မည်',
    galaxyCommitPlaceholder: 'Commit မှတ်ချက် (ထည့်လိုပါက)',
    galaxyResetDraft: 'ပြန်စမည်',
    galaxyPublish: 'servers.txt သို့ Live တင်မည်',
    galaxyPublishing: 'တင်နေသည်...',
    galaxyPublishedToast: (count) =>
      `Node ${count} ခုကို servers.txt သို့ တင်ပြီး Firebase Memory ထဲ သိမ်းဆည်းပြီးပါပြီ။`,
    galaxyRestoreSnapshot: 'ပြန်ယူမည်',
    galaxyEmptyMemory:
      'ပြင်ဆင်မှုမှတ်တမ်း မရှိသေးပါ။ Mononote မှ ပြင်သမျှကို Firebase ထဲတွင် AI မှတ်မိနေစေရန် အမြဲသိမ်းပေးပါမည်။',
    galaxyRefreshLive: 'Live ပြန်ခေါ်',
  },
};
