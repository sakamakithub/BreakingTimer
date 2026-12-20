// --- ユーザー設定（localStorage保存） ---
const SETTINGS_STORAGE_KEY = 'break_timer_settings';
let settings = {
    shiftMode: 'day',       // 'day'（日勤: 0:00切替） | 'night'（夜勤: 昼12:00切替）
    requiredMinutes: 60,    // 45 | 60
    notifications: {
        before5min: true,    // 時間指定: 終了5分前
        exactEnd: true,      // 時間指定: 定刻終了
        forgot10min: true,   // 時間指定: 押し忘れ確認（+10分）
        elapsed30min: true,  // カウントアップ: 30分経過
        elapsed45min: false, // カウントアップ: 45分経過（初期オフ）
        elapsed60min: false, // カウントアップ: 60分経過（初期オフ）
        totalRequired: true  // 共通: 合計法定休憩時間達成（45分以上 / 60分以上）
    }
};

// --- 状態管理 ---
let state = {
    isBreak: false,
    startTime: null,      // セッション開始時刻 (timestamp)
    totalSeconds: 0,      // 当日の累計休憩秒数
    presetMinutes: 0,     // セットした時間 (0ならカウントアップのみ)
    logs: [],             // { id, startAt, endAt, preset, finalDuration, finalSeconds, minutes }
    activeNotificationIds: [] // プッシュ通知の予約ID配列
};

// 削除対象の一時保持
let pendingDeleteAction = null;
let pendingEditLogId = null;

// 開発者・チェックモード パスワード
const DEV_PASSWORD = "120909";
let longPressTimer = null;
const LONG_PRESS_DURATION = 1500; // 1.5秒長押し

// --- DOM要素 ---
const el = {
    appTitle: document.getElementById('app-title'),
    timerView: document.getElementById('timer-view'),
    historyView: document.getElementById('history-view'),
    btnMenuOpen: document.getElementById('btn-menu-open'),
    btnMenuClose: document.getElementById('btn-menu-close'),
    sideDrawerOverlay: document.getElementById('side-drawer-overlay'),
    btnSettings: document.getElementById('btn-settings'),
    settingsModal: document.getElementById('settings-modal'),
    btnCloseSettings: document.getElementById('btn-close-settings'),
    btnOpenAppUpdate: document.getElementById('btn-open-app-update'),
    appUpdateModal: document.getElementById('app-update-modal'),
    btnCloseAppUpdate: document.getElementById('btn-close-app-update'),
    btnCancelAppUpdate: document.getElementById('btn-cancel-app-update'),
    btnExecuteAppUpdate: document.getElementById('btn-execute-app-update'),
    settingOptionBtns: document.querySelectorAll('.setting-option-btn'),
    shiftModeHint: document.getElementById('shift-mode-hint'),
    warningModalMessage: document.getElementById('warning-modal-message'),
    avoidOverlayTitle: document.getElementById('avoid-overlay-title'),
    btnHistoryView: document.getElementById('btn-history-view'),
    btnBackToTimer: document.getElementById('btn-back-to-timer'),
    historyDatePicker: document.getElementById('history-date-picker'),
    historyTotalMinutes: document.getElementById('history-total-minutes'),
    historyLogList: document.getElementById('history-log-list'),
    btnDeleteSelectedDay: document.getElementById('btn-delete-selected-day'),
    btnDeleteAllHistory: document.getElementById('btn-delete-all-history'),
    auditLogList: document.getElementById('audit-log-list'),
    timerBox: document.getElementById('timer-box'),
    timerInputWrapper: document.getElementById('timer-input-wrapper'),
    inputCustomMinutes: document.getElementById('input-custom-minutes'),
    btnConfirmMinutes: document.getElementById('btn-confirm-minutes'),
    currentTimer: document.getElementById('current-timer'),
    timerLabel: document.getElementById('timer-label'),
    totalMinutes: document.getElementById('total-minutes'),
    remainingMinutes: document.getElementById('remaining-minutes'),
    remainingUnit: document.getElementById('remaining-unit'),
    btnStart: document.getElementById('btn-start'),
    btnEnd: document.getElementById('btn-end'),
    currentDate: document.getElementById('current-date'),
    lastAction: document.getElementById('last-action'),
    btnReset: document.getElementById('btn-reset'),
    presetBtns: document.querySelectorAll('.btn-preset'),
    logList: document.getElementById('log-list'),
    btnGuide: document.getElementById('btn-guide'),
    guideModal: document.getElementById('guide-modal'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    warningModal: document.getElementById('warning-modal'),
    btnCloseWarning: document.getElementById('btn-close-warning'),
    btnTestNotification: document.getElementById('btn-test-notification'),
    // 削除確認モーダル
    confirmDeleteModal: document.getElementById('confirm-delete-modal'),
    confirmDeleteTitle: document.getElementById('confirm-delete-title'),
    confirmDeleteMessage: document.getElementById('confirm-delete-message'),
    btnCancelDelete: document.getElementById('btn-cancel-delete'),
    btnExecuteDelete: document.getElementById('btn-execute-delete'),
    // 当日履歴個別修正モーダル
    editLogModal: document.getElementById('edit-log-modal'),
    editLogTargetText: document.getElementById('edit-log-target-text'),
    btnCloseEditLog: document.getElementById('btn-close-edit-log'),
    btnCancelEditLog: document.getElementById('btn-cancel-edit-log'),
    btnDeleteSingleLog: document.getElementById('btn-delete-single-log'),
    // 反省書回避成功オーバーレイ
    avoidWarningOverlay: document.getElementById('avoid-warning-overlay'),
    btnCloseAvoidOverlay: document.getElementById('btn-close-avoid-overlay'),
    // 開発者・チェックモード
    devAuthModal: document.getElementById('dev-auth-modal'),
    devPasswordInput: document.getElementById('dev-password-input'),
    devAuthError: document.getElementById('dev-auth-error'),
    btnCloseDevAuth: document.getElementById('btn-close-dev-auth'),
    btnCancelDevAuth: document.getElementById('btn-cancel-dev-auth'),
    btnConfirmDevAuth: document.getElementById('btn-confirm-dev-auth'),
    devMenuModal: document.getElementById('dev-menu-modal'),
    btnCloseDevMenu: document.getElementById('btn-close-dev-menu'),
    btnExitDevMenu: document.getElementById('btn-exit-dev-menu'),
    btnTestAvoidOverlay: document.getElementById('btn-test-avoid-overlay'),
    btnTestWarningModal: document.getElementById('btn-test-warning-modal'),
    btnTestPwaBanner: document.getElementById('btn-test-pwa-banner'),
    btnSetTime59: document.getElementById('btn-set-time-59'),
    btnSetTime60: document.getElementById('btn-set-time-60'),
    btnSetTime61: document.getElementById('btn-set-time-61'),
    btnInjectDummyLogs: document.getElementById('btn-inject-dummy-logs'),
    btnPushEnd: document.getElementById('btn-push-end'),
    btnPush5min: document.getElementById('btn-push-5min'),
    btnPush10minOver: document.getElementById('btn-push-10min-over'),
    btnPush30min: document.getElementById('btn-push-30min'),
    btnPush45min: document.getElementById('btn-push-45min'),
    btnPush60min: document.getElementById('btn-push-60min'),
    btnClearCacheReload: document.getElementById('btn-clear-cache-reload'),
    btnPurgeAllData: document.getElementById('btn-purge-all-data'),
    // Androidインストール手順モーダル
    btnOpenAndroidGuide: document.getElementById('btn-open-android-guide'),
    androidGuideModal: document.getElementById('android-guide-modal'),
    btnCloseAndroidGuide: document.getElementById('btn-close-android-guide'),
    btnBackFromAndroidGuide: document.getElementById('btn-back-from-android-guide'),
    btnToggleRougan: document.getElementById('btn-toggle-rougan')
};

// --- 初期化 ---
window.onload = () => {
    // キャッシュ回避パラメータの自動クリーンアップ
    if (window.location.search.includes('nocache=')) {
        window.history.replaceState(null, '', window.location.pathname);
    }

    initTheme();
    initRouganMode();
    initSettings();
    initPwaInstallBanner();
    loadState();
    updateDisplay();
    startClock();

    // 隠し機能：最下部クレジット・バージョン表記タップでダークモード切り替え
    const creditElements = document.querySelectorAll('.credits, .version-label');
    creditElements.forEach(item => {
        item.onclick = toggleDarkMode;
    });

    // イベントリスナー
    el.btnStart.onclick = handleStart;
    el.btnEnd.onclick = handleEnd;
    el.btnReset.onclick = handleReset;

    // 時間設定ボックスのタップイベント
    if (el.timerBox) {
        el.timerBox.onclick = (e) => {
            if (state.isBreak || e.target.closest('#timer-input-wrapper')) return;
            openCustomTimeInput();
        };
    }

    if (el.btnConfirmMinutes) {
        el.btnConfirmMinutes.onclick = confirmCustomMinutes;
    }

    if (el.inputCustomMinutes) {
        el.inputCustomMinutes.onkeydown = (e) => {
            if (e.key === 'Enter') confirmCustomMinutes();
        };
    }

    // ハンバーガーメニュー（右スライドイン・ドロワー）
    if (el.btnMenuOpen) {
        el.btnMenuOpen.onclick = openSideDrawer;
    }
    if (el.btnMenuClose) {
        el.btnMenuClose.onclick = closeSideDrawer;
    }
    if (el.sideDrawerOverlay) {
        el.sideDrawerOverlay.onclick = (e) => {
            if (e.target === el.sideDrawerOverlay) closeSideDrawer();
        };
    }

    // 設定モーダル
    if (el.btnSettings) {
        el.btnSettings.onclick = () => {
            closeSideDrawer();
            updateSettingsUI();
            if (el.settingsModal) el.settingsModal.classList.add('active');
        };
    }
    if (el.btnCloseSettings) {
        el.btnCloseSettings.onclick = () => {
            if (el.settingsModal) el.settingsModal.classList.remove('active');
        };
    }
    if (el.settingsModal) {
        el.settingsModal.onclick = (e) => {
            if (e.target === el.settingsModal) el.settingsModal.classList.remove('active');
        };
    }

    // アプリ更新確認モーダル（モーダル on モーダル）
    const closeAppUpdateModal = () => {
        if (el.appUpdateModal) el.appUpdateModal.classList.remove('active');
    };
    if (el.btnOpenAppUpdate) {
        el.btnOpenAppUpdate.onclick = () => {
            if (el.appUpdateModal) el.appUpdateModal.classList.add('active');
        };
    }
    if (el.btnCloseAppUpdate) {
        el.btnCloseAppUpdate.onclick = closeAppUpdateModal;
    }
    if (el.btnCancelAppUpdate) {
        el.btnCancelAppUpdate.onclick = closeAppUpdateModal;
    }
    if (el.appUpdateModal) {
        el.appUpdateModal.onclick = (e) => {
            if (e.target === el.appUpdateModal) closeAppUpdateModal();
        };
    }
    if (el.btnExecuteAppUpdate) {
        el.btnExecuteAppUpdate.onclick = () => {
            el.btnExecuteAppUpdate.disabled = true;
            el.btnExecuteAppUpdate.textContent = '更新中...';
            executeSuperReload();
        };
    }
    if (el.settingOptionBtns && el.settingOptionBtns.length > 0) {
        el.settingOptionBtns.forEach(btn => {
            btn.onclick = () => {
                const key = btn.dataset.setting;
                const rawValue = btn.dataset.value;
                if (key === 'shiftMode') {
                    settings.shiftMode = rawValue === 'night' ? 'night' : 'day';
                } else if (key === 'requiredMinutes') {
                    settings.requiredMinutes = parseInt(rawValue, 10) === 45 ? 45 : 60;
                }
                saveSettings();
                updateSettingsUI();
                updateDisplay();
            };
        });
    }

    // 画面遷移（データ確認画面とタイマー画面）
    if (el.btnHistoryView && el.btnBackToTimer) {
        el.btnHistoryView.onclick = () => {
            closeSideDrawer();
            el.timerView.style.display = 'none';
            el.historyView.style.display = 'flex';
            const todayKey = getDateKey(new Date());
            el.historyDatePicker.value = todayKey;
            renderHistoryForDate(el.historyDatePicker.value);
            renderAuditLogs();
        };

        el.btnBackToTimer.onclick = () => {
            el.historyView.style.display = 'none';
            el.timerView.style.display = 'flex';
        };
    }

    if (el.historyDatePicker) {
        el.historyDatePicker.onchange = () => {
            renderHistoryForDate(el.historyDatePicker.value);
        };
    }

    // 履歴削除ボタンイベント
    if (el.btnDeleteSelectedDay) {
        el.btnDeleteSelectedDay.onclick = openDeleteSelectedDayModal;
    }
    if (el.btnDeleteAllHistory) {
        el.btnDeleteAllHistory.onclick = openDeleteAllHistoryModal;
    }
    if (el.btnCancelDelete) {
        el.btnCancelDelete.onclick = closeDeleteConfirmModal;
    }
    if (el.btnExecuteDelete) {
        el.btnExecuteDelete.onclick = executeDeleteAction;
    }
    if (el.confirmDeleteModal) {
        el.confirmDeleteModal.onclick = (e) => {
            if (e.target === el.confirmDeleteModal) closeDeleteConfirmModal();
        };
    }

    // 当日履歴個別修正モーダルイベント
    if (el.btnCloseEditLog) {
        el.btnCloseEditLog.onclick = closeEditLogModal;
    }
    if (el.btnCancelEditLog) {
        el.btnCancelEditLog.onclick = closeEditLogModal;
    }
    if (el.btnDeleteSingleLog) {
        el.btnDeleteSingleLog.onclick = executeDeleteSingleLog;
    }
    if (el.editLogModal) {
        el.editLogModal.onclick = (e) => {
            if (e.target === el.editLogModal) closeEditLogModal();
        };
    }

    // 反省書回避成功オーバーレイ
    if (el.btnCloseAvoidOverlay) {
        el.btnCloseAvoidOverlay.onclick = () => el.avoidWarningOverlay.classList.remove('active');
    }
    if (el.avoidWarningOverlay) {
        el.avoidWarningOverlay.onclick = (e) => {
            if (e.target === el.avoidWarningOverlay) el.avoidWarningOverlay.classList.remove('active');
        };
    }

    // モーダル関連
    el.btnGuide.onclick = () => {
        closeSideDrawer();
        el.guideModal.classList.add('active');
    };
    el.btnCloseModal.onclick = () => el.guideModal.classList.remove('active');
    el.guideModal.onclick = (e) => {
        if (e.target === el.guideModal) el.guideModal.classList.remove('active');
    };
    if (el.btnToggleRougan) {
        el.btnToggleRougan.onclick = toggleRouganMode;
    }

    // Android版インストール手順モーダル（モーダル on モーダル）
    if (el.btnOpenAndroidGuide) {
        el.btnOpenAndroidGuide.onclick = () => {
            if (el.androidGuideModal) el.androidGuideModal.classList.add('active');
        };
    }
    if (el.btnCloseAndroidGuide) {
        el.btnCloseAndroidGuide.onclick = () => {
            if (el.androidGuideModal) el.androidGuideModal.classList.remove('active');
        };
    }
    if (el.btnBackFromAndroidGuide) {
        el.btnBackFromAndroidGuide.onclick = () => {
            if (el.androidGuideModal) el.androidGuideModal.classList.remove('active');
        };
    }
    if (el.androidGuideModal) {
        el.androidGuideModal.onclick = (e) => {
            if (e.target === el.androidGuideModal) el.androidGuideModal.classList.remove('active');
        };
    }

    // 60分警告モーダル
    if (el.btnCloseWarning) {
        el.btnCloseWarning.onclick = () => el.warningModal.classList.remove('active');
    }
    if (el.warningModal) {
        el.warningModal.onclick = (e) => {
            if (e.target === el.warningModal) el.warningModal.classList.remove('active');
        };
    }

    el.presetBtns.forEach(btn => {
        btn.onclick = () => {
            if (state.isBreak) return;
            const mins = parseInt(btn.dataset.minutes);
            state.presetMinutes = (state.presetMinutes === mins) ? 0 : mins;
            if (el.timerInputWrapper) el.timerInputWrapper.style.display = 'none';
            if (el.currentTimer) el.currentTimer.style.display = 'block';
            updateDisplay();
        };
    });

    if (el.btnTestNotification) {
        el.btnTestNotification.onclick = handleTestNotification;
    }

    // タイトル長押し（チェックモード認証）のセットアップ
    setupLongPress();

    // 開発者認証モーダルイベント
    if (el.btnCloseDevAuth) el.btnCloseDevAuth.onclick = closeDevAuthModal;
    if (el.btnCancelDevAuth) el.btnCancelDevAuth.onclick = closeDevAuthModal;
    if (el.btnConfirmDevAuth) el.btnConfirmDevAuth.onclick = verifyDevPassword;
    if (el.devPasswordInput) {
        el.devPasswordInput.onkeydown = (e) => {
            if (e.key === 'Enter') verifyDevPassword();
        };
    }
    if (el.devAuthModal) {
        el.devAuthModal.onclick = (e) => {
            if (e.target === el.devAuthModal) closeDevAuthModal();
        };
    }

    // チェックモードメニューイベント
    if (el.btnCloseDevMenu) el.btnCloseDevMenu.onclick = closeDevMenuModal;
    if (el.btnExitDevMenu) el.btnExitDevMenu.onclick = closeDevMenuModal;
    if (el.devMenuModal) {
        el.devMenuModal.onclick = (e) => {
            if (e.target === el.devMenuModal) closeDevMenuModal();
        };
    }

    // 演出テスト
    if (el.btnTestAvoidOverlay) {
        el.btnTestAvoidOverlay.onclick = () => {
            closeDevMenuModal();
            el.avoidWarningOverlay.classList.add('active');
        };
    }
    if (el.btnTestWarningModal) {
        el.btnTestWarningModal.onclick = () => {
            closeDevMenuModal();
            el.warningModal.classList.add('active');
        };
    }
    if (el.btnTestPwaBanner) {
        el.btnTestPwaBanner.onclick = () => {
            closeDevMenuModal();
            sessionStorage.removeItem('pwa_banner_dismissed');
            const banner = document.getElementById('pwa-install-banner');
            if (banner) {
                const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
                const androidAction = document.getElementById('pwa-android-action');
                const iosAction = document.getElementById('pwa-ios-action');
                const fallbackAction = document.getElementById('pwa-fallback-action');
                if (isIOS) {
                    if (window.renderPwaIosGuide) window.renderPwaIosGuide();
                    if (iosAction) iosAction.style.display = 'flex';
                    if (androidAction) androidAction.style.display = 'none';
                    if (fallbackAction) fallbackAction.style.display = 'none';
                } else {
                    if (androidAction) androidAction.style.display = 'flex';
                    if (iosAction) iosAction.style.display = 'none';
                    if (fallbackAction) fallbackAction.style.display = 'none';
                }
                banner.classList.add('show');
                banner.setAttribute('aria-hidden', 'false');
            }
        };
    }

    // 時間・データ操作
    if (el.btnSetTime59) el.btnSetTime59.onclick = () => setSimulatedBreakTime(59 * 60);
    if (el.btnSetTime60) el.btnSetTime60.onclick = () => setSimulatedBreakTime(60 * 60);
    if (el.btnSetTime61) el.btnSetTime61.onclick = () => setSimulatedBreakTime(61 * 60);
    if (el.btnInjectDummyLogs) el.btnInjectDummyLogs.onclick = injectDummyLogs;

    // プッシュ通知即時テスト
    if (el.btnPushEnd) {
        el.btnPushEnd.onclick = () => sendDevImmediatePush("休憩終了", "休憩終了です、タイムカードを切って終了ボタンを押してください。");
    }
    if (el.btnPush5min) {
        el.btnPush5min.onclick = () => sendDevImmediatePush("休憩終了の5分前", "休憩終了5分前です。戻る準備をしましょう。");
    }
    if (el.btnPush10minOver) {
        el.btnPush10minOver.onclick = () => sendDevImmediatePush("休憩終了の押し忘れ確認", "休憩予定時間から10分経過しました。休憩終了を押し忘れていませんか？");
    }
    if (el.btnPush30min) {
        el.btnPush30min.onclick = () => sendDevImmediatePush("休憩経過通知", "休憩開始から30分が経過しました。");
    }
    if (el.btnPush45min) {
        el.btnPush45min.onclick = () => sendDevImmediatePush("休憩経過通知", "休憩開始から45分が経過しました。");
    }
    if (el.btnPush60min) {
        el.btnPush60min.onclick = () => sendDevImmediatePush("休憩経過通知", "休憩開始から1時間が経過しました。");
    }
    if (el.btnClearCacheReload) {
        el.btnClearCacheReload.onclick = handleClearCacheAndReload;
    }
    if (el.btnPurgeAllData) {
        el.btnPurgeAllData.onclick = handlePurgeAllData;
    }
};

// --- 開発者・チェックモード制御 ---

function setupLongPress() {
    if (!el.appTitle) return;

    const startPress = (e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        longPressTimer = setTimeout(() => {
            if (navigator.vibrate) {
                try { navigator.vibrate(50); } catch (err) { }
            }
            openDevAuthModal();
        }, LONG_PRESS_DURATION);
    };

    const cancelPress = () => {
        if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
        }
    };

    el.appTitle.addEventListener('pointerdown', startPress);
    el.appTitle.addEventListener('pointerup', cancelPress);
    el.appTitle.addEventListener('pointerleave', cancelPress);
    el.appTitle.addEventListener('pointercancel', cancelPress);
    el.appTitle.addEventListener('contextmenu', (e) => e.preventDefault());
}

function openDevAuthModal() {
    if (!el.devAuthModal) return;
    el.devPasswordInput.value = '';
    el.devAuthError.style.display = 'none';
    el.devAuthModal.classList.add('active');
    setTimeout(() => {
        if (el.devPasswordInput) el.devPasswordInput.focus();
    }, 200);
}

function closeDevAuthModal() {
    if (!el.devAuthModal) return;
    el.devAuthModal.classList.remove('active');
}

function verifyDevPassword() {
    if (el.devPasswordInput.value.trim() === DEV_PASSWORD) {
        closeDevAuthModal();
        openDevMenuModal();
    } else {
        el.devAuthError.style.display = 'block';
        el.devPasswordInput.focus();
        el.devPasswordInput.select();
    }
}

function openDevMenuModal() {
    if (!el.devMenuModal) return;
    el.devMenuModal.classList.add('active');
}

function closeDevMenuModal() {
    if (!el.devMenuModal) return;
    el.devMenuModal.classList.remove('active');
}

// 時間シミュレーション（指定秒数に合計時間を設定）
function setSimulatedBreakTime(seconds) {
    state.totalSeconds = seconds;
    const todayKey = getDateKey(new Date());
    saveDayData(todayKey, state.totalSeconds, state.logs);
    state.lastAction = `テスト: 合計時間を${Math.floor(seconds / 60)}分に変更`;
    saveState();
    updateDisplay();
    alert(`本日の合計休憩時間を【${Math.floor(seconds / 60)}分】に変更しました。\n終了時の判定や画面表示をご確認ください。`);
}

// テスト用ダミー履歴データの注入
function injectDummyLogs() {
    const now = new Date();
    const todayKey = getDateKey(now);

    const dummy1 = {
        id: Date.now() - 7200000,
        startAt: "10:00",
        endAt: "10:15",
        preset: 15,
        finalSeconds: 900,
        finalDuration: "15:00",
        minutes: 15
    };
    const dummy2 = {
        id: Date.now() - 3600000,
        startAt: "12:00",
        endAt: "12:45",
        preset: 45,
        finalSeconds: 2700,
        finalDuration: "45:00",
        minutes: 45
    };

    state.logs = [dummy1, dummy2];
    state.totalSeconds = 3600; // 60分
    saveDayData(todayKey, state.totalSeconds, state.logs);
    state.lastAction = "テスト: ダミー履歴データを注入 (合計60分)";
    saveState();
    updateDisplay();
    alert("ダミー履歴データ（10:00-10:15 15分、12:00-12:45 45分 / 合計60分）を注入しました。");
}

// プッシュ通知の即時テスト送信
async function sendDevImmediatePush(headingsText, contentsText) {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async function (OneSignal) {
        try {
            const subscriptionId = OneSignal.User.PushSubscription.id;
            if (!subscriptionId) {
                alert("OneSignalの購読IDが取得できませんでした。\n通知が許可されているかご確認ください。");
                return;
            }

            const payload = {
                action: "test",
                subscriptionId: subscriptionId,
                headingsText: headingsText,
                contentsText: contentsText
            };

            const res = await fetch("/api/notify", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json; charset=utf-8"
                },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                alert(`【テスト通知送信完了】\n見出し: ${headingsText}\n内容: ${contentsText}`);
            } else {
                const errData = await res.json().catch(() => ({}));
                console.error("送信エラー:", errData);
                alert("送信エラーが発生しました。コンソールをご確認ください。");
            }
        } catch (e) {
            console.error("即時通知テストエラー:", e);
            alert("通知処理中にエラーが発生しました。");
        }
    });
}

// データを保持したままキャッシュ消去＆スーパーリロードを実行
async function executeSuperReload() {
    try {
        // 1. 全CacheStorageを削除（localStorageの休憩データや設定は保持）
        if ('caches' in window) {
            const cacheNames = await caches.keys();
            await Promise.all(cacheNames.map(name => caches.delete(name)));
            console.log("すべてのキャッシュを消去しました:", cacheNames);
        }

        // 2. Service Workerを登録解除
        if ('serviceWorker' in navigator) {
            const registrations = await navigator.serviceWorker.getRegistrations();
            for (const reg of registrations) {
                await reg.unregister();
            }
            console.log("Service Workerを登録解除しました");
        }

        // 3. キャッシュバスター付きで再読み込み
        window.location.href = window.location.pathname + '?nocache=' + Date.now();
    } catch (e) {
        console.error("キャッシュクリアエラー:", e);
        // エラー時も強制リロードを試みる
        window.location.href = window.location.pathname + '?nocache=' + Date.now();
    }
}

// キャッシュを全消去して再読み込み（開発者メニュー用）
async function handleClearCacheAndReload() {
    if (!confirm("キャッシュを完全に消去して最新コードを再読み込みします。\n※休憩データや記録は消えません。実行しますか？")) {
        return;
    }
    await executeSuperReload();
}

// 全履歴情報・操作ログの完全初期化
function handlePurgeAllData() {
    if (!confirm("過去の休憩データおよび削除記録（監査ログ）も含め、すべての履歴情報を完全消去して初期状態に戻します。\n本当によろしいですか？")) {
        return;
    }

    if (state.activeNotificationIds && state.activeNotificationIds.length > 0) {
        cancelNotifications(state.activeNotificationIds);
    }

    localStorage.removeItem('break_timer_v2_state');
    localStorage.removeItem('break_timer_daily_history');
    localStorage.removeItem('break_timer_audit_logs');

    state = {
        isBreak: false,
        startTime: null,
        totalSeconds: 0,
        presetMinutes: 0,
        logs: [],
        activeNotificationIds: [],
        lastAction: "全データを完全初期化しました"
    };

    updateDisplay();
    const selectedDateKey = el.historyDatePicker ? el.historyDatePicker.value : '';
    if (selectedDateKey) renderHistoryForDate(selectedDateKey);
    renderAuditLogs();

    closeDevMenuModal();
    alert("すべての休憩データ・操作ログを完全消去しました。");
}

// --- アクションハンドラ ---

function handleStart() {
    if (state.isBreak) return;

    // 万一前回分の未キャンセル通知IDが残っていれば先にキャンセル
    if (state.activeNotificationIds && state.activeNotificationIds.length > 0) {
        const leftoverIds = [...state.activeNotificationIds];
        state.activeNotificationIds = [];
        cancelNotifications(leftoverIds);
    }

    state.isBreak = true;
    const sessionStartTime = Date.now();
    state.startTime = sessionStartTime;

    const now = new Date();
    state.lastAction = `開始: ${formatTime(now)} ${state.presetMinutes > 0 ? `(${state.presetMinutes}分セット)` : ''}`;

    // 合計休憩時間が法定＋1分（46分 or 61分）に達するまでの残り秒数を計算
    const requiredMinutes = settings.requiredMinutes || 60;
    const targetMinutes = requiredMinutes + 1;
    const targetRemainingSeconds = Math.max(0, targetMinutes * 60 - state.totalSeconds);

    // プッシュ通知の予約（設定のオン／オフに応じて予約）
    scheduleNotifications(state.presetMinutes, targetRemainingSeconds, requiredMinutes, settings.notifications).then(ids => {
        if (!ids || ids.length === 0) return;

        // 予約完了前に停止・リセット・別セッション開始されていた場合は即座にキャンセル
        if (!state.isBreak || state.startTime !== sessionStartTime) {
            cancelNotifications(ids);
            return;
        }

        state.activeNotificationIds = ids;
        saveState(); // 予約ID保存のため上書き
    });

    saveState();
    updateDisplay();
}

function handleEnd() {
    if (!state.isBreak) return;

    const now = Date.now();
    const elapsedSeconds = Math.floor((now - state.startTime) / 1000);

    // 終了時は通知をすべてキャンセル
    if (state.activeNotificationIds && state.activeNotificationIds.length > 0) {
        const idsToCancel = [...state.activeNotificationIds];
        state.activeNotificationIds = [];
        cancelNotifications(idsToCancel);
    }

    // 30秒未満の誤タップ停止は履歴に残さず状態だけ戻す
    if (elapsedSeconds < 30) {
        state.isBreak = false;
        state.startTime = null;
        state.presetMinutes = 0;
        saveState();
        updateDisplay();
        return;
    }

    // 休憩ごとの端数が30秒未満なら切り捨て、30秒以上はそのまま加算
    const countedSeconds = normalizeBreakSeconds(elapsedSeconds);
    const startAt = formatTime(new Date(state.startTime));
    const endAt = formatTime(new Date(now));
    const minutes = Math.floor(countedSeconds / 60);

    // 履歴記録（00:00‐00:00（00分）形式用のデータ保持）
    const logEntry = {
        id: Date.now(),
        startAt: startAt,
        endAt: endAt,
        preset: state.presetMinutes,
        finalSeconds: countedSeconds,
        finalDuration: formatDuration(countedSeconds),
        minutes: minutes
    };

    // 時間の昇順で追加（古い順に上から下へ）
    state.logs.push(logEntry);
    state.totalSeconds += countedSeconds;

    // 日別履歴にも即時保存
    const todayKey = getDateKey(new Date());
    saveDayData(todayKey, state.totalSeconds, state.logs);

    // 状態リセット
    state.isBreak = false;
    state.startTime = null;
    state.presetMinutes = 0;
    state.lastAction = `終了: ${endAt}`;

    saveState();
    updateDisplay();

    // 判定：必要休憩時間+1分以上で反省書回避成功、必要休憩時間ジャスト〜+1分未満で警告
    const requiredMinutes = settings.requiredMinutes || 60;
    const requiredSeconds = requiredMinutes * 60;
    const safeSeconds = requiredSeconds + 60;

    if (state.totalSeconds >= safeSeconds) {
        if (el.avoidOverlayTitle) {
            const label = requiredMinutes === 60 ? '1時間' : `${requiredMinutes}分`;
            el.avoidOverlayTitle.innerHTML = `本日の休憩時間が<br>${label}を突破しました！`;
        }
        if (el.avoidWarningOverlay) {
            el.avoidWarningOverlay.classList.add('active');
        }
    } else if (state.totalSeconds >= requiredSeconds && state.totalSeconds < safeSeconds) {
        if (el.warningModalMessage) {
            el.warningModalMessage.textContent = `合計時間が${requiredMinutes}分ピッタリです、ターミナルの時計との誤差により休憩不足になる可能性があります。ご注意ください。`;
        }
        if (el.warningModal) {
            el.warningModal.classList.add('active');
        }
    }
}

// 本日分のリセット（今日のみ固定）
function handleReset() {
    if (confirm('本日分の休憩データをリセットしますか？\nこの操作は取り消せません。')) {
        if (state.activeNotificationIds && state.activeNotificationIds.length > 0) {
            cancelNotifications(state.activeNotificationIds);
        }
        state = {
            isBreak: false,
            startTime: null,
            totalSeconds: 0,
            presetMinutes: 0,
            logs: [],
            activeNotificationIds: [],
            lastAction: "本日分の休憩データをリセットしました"
        };
        // 本日の日別履歴もクリア
        const todayKey = getDateKey(new Date());
        saveDayData(todayKey, 0, []);

        localStorage.removeItem('break_timer_v2_state');
        addAuditLog('本日分の休憩データをリセット');
        updateDisplay();
    }
}

// --- 削除確認モーダル操作 ---
function openDeleteSelectedDayModal() {
    const selectedDateKey = el.historyDatePicker.value;
    if (!selectedDateKey) return;
    const parts = selectedDateKey.split('-');
    const displayDate = `${parseInt(parts[1], 10)}月${parseInt(parts[2], 10)}日`;

    pendingDeleteAction = { type: 'day', dateKey: selectedDateKey, displayDate };
    el.confirmDeleteTitle.textContent = "休憩データの削除";
    el.confirmDeleteMessage.textContent = `${displayDate}のデータを削除しますか？\nこの操作は取り消せません。`;
    el.confirmDeleteModal.classList.add('active');
}

function openDeleteAllHistoryModal() {
    pendingDeleteAction = { type: 'all' };
    el.confirmDeleteTitle.textContent = "全履歴の削除";
    el.confirmDeleteMessage.textContent = "これまでの全履歴を削除しますか？\nこの操作は取り消せません。";
    el.confirmDeleteModal.classList.add('active');
}

function closeDeleteConfirmModal() {
    pendingDeleteAction = null;
    el.confirmDeleteModal.classList.remove('active');
}

function executeDeleteAction() {
    if (!pendingDeleteAction) return;

    if (pendingDeleteAction.type === 'day') {
        const { dateKey, displayDate } = pendingDeleteAction;
        deleteDayData(dateKey);

        const todayKey = getDateKey(new Date());
        if (dateKey === todayKey) {
            state.logs = [];
            state.totalSeconds = 0;
            state.lastAction = `${displayDate}の履歴を削除しました`;
            saveState();
            updateDisplay();
        }

        addAuditLog(`${displayDate}の履歴削除`);
        renderHistoryForDate(dateKey);
        renderAuditLogs();
    } else if (pendingDeleteAction.type === 'all') {
        localStorage.removeItem('break_timer_daily_history');
        state.logs = [];
        state.totalSeconds = 0;
        state.lastAction = "全履歴を削除しました";
        saveState();
        updateDisplay();

        addAuditLog('全履歴削除');
        renderHistoryForDate(el.historyDatePicker.value);
        renderAuditLogs();
    }

    closeDeleteConfirmModal();
}

// --- 当日履歴の個別修正・削除モーダル ---
function openEditLogModal(log) {
    if (!log) return;
    pendingEditLogId = log.id;
    const minutes = log.minutes !== undefined ? log.minutes : Math.floor((log.finalSeconds || 0) / 60);
    const endAt = log.endAt || '--:--';
    el.editLogTargetText.textContent = `${log.startAt}‐${endAt}（${minutes}分）`;
    el.editLogModal.classList.add('active');
}

function closeEditLogModal() {
    pendingEditLogId = null;
    el.editLogModal.classList.remove('active');
}

function executeDeleteSingleLog() {
    if (!pendingEditLogId) return;

    const targetIndex = state.logs.findIndex(l => l.id === pendingEditLogId);
    if (targetIndex !== -1) {
        const removed = state.logs.splice(targetIndex, 1)[0];
        const removedSeconds = removed.finalSeconds || ((removed.minutes || 0) * 60);
        state.totalSeconds = Math.max(0, state.totalSeconds - removedSeconds);

        const minutes = removed.minutes !== undefined ? removed.minutes : Math.floor(removedSeconds / 60);
        const endAt = removed.endAt || '--:--';
        addAuditLog(`当日の履歴個別削除（${removed.startAt}‐${endAt} ${minutes}分）`);

        const todayKey = getDateKey(new Date());
        saveDayData(todayKey, state.totalSeconds, state.logs);
        state.lastAction = `履歴を1件削除しました`;

        saveState();
        updateDisplay();
    }

    closeEditLogModal();
}

// --- 更新ロジック ---

function startClock() {
    updateClockDisplay();
    setInterval(() => {
        updateClockDisplay();
        if (state.isBreak) {
            updateCurrentTimer();
        }
    }, 1000);
}

function updateClockDisplay() {
    const now = new Date();
    const days = ['日', '月', '火', '水', '木', '金', '土'];
    const datePart = `${now.getMonth() + 1}/${now.getDate()}(${days[now.getDay()]})`;
    const timePart = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    el.currentDate.innerHTML = `${datePart} <span class="clock-time">${timePart}</span>`;
}

function updateCurrentTimer() {
    if (!state.isBreak || !state.startTime) return;

    const elapsedSeconds = Math.floor((Date.now() - state.startTime) / 1000);

    if (state.presetMinutes > 0) {
        const totalPresetSeconds = state.presetMinutes * 60;
        const remainingSeconds = totalPresetSeconds - elapsedSeconds;

        if (remainingSeconds >= 0) {
            // カウントダウン中
            el.timerLabel.textContent = "のこり時間";
            el.timerLabel.classList.remove('overtime');
            el.currentTimer.textContent = formatDuration(remainingSeconds);
            el.currentTimer.classList.remove('overtime');
            if (remainingSeconds <= 300) el.currentTimer.classList.add('warning');
            else el.currentTimer.classList.remove('warning');
        } else {
            // 0秒経過後のカウントアップ
            el.timerLabel.textContent = "セット時間を超過";
            el.timerLabel.classList.add('overtime');
            el.currentTimer.textContent = formatDuration(Math.abs(remainingSeconds));
            el.currentTimer.classList.add('overtime');
            el.currentTimer.classList.remove('warning');
        }
    } else {
        // 通常カウントアップ
        el.timerLabel.textContent = "今回の経過時間";
        el.timerLabel.classList.remove('overtime');
        el.currentTimer.textContent = formatDuration(elapsedSeconds);
        el.currentTimer.classList.remove('warning', 'overtime');
    }

    // 計測中も残り休憩時間と本日合計をリアルタイム更新
    updateTotals();
}

function updateDisplay() {
    el.btnStart.disabled = state.isBreak;
    el.btnEnd.disabled = !state.isBreak;

    if (state.isBreak) {
        el.currentTimer.classList.add('active');
        if (el.timerBox) el.timerBox.classList.remove('editable');
        if (el.timerInputWrapper) el.timerInputWrapper.style.display = 'none';
        if (el.currentTimer) el.currentTimer.style.display = 'block';
        el.presetBtns.forEach(b => b.disabled = true);

        // セット時間がある場合は「のこり時間」、ない場合は「今回の経過時間」
        if (state.presetMinutes > 0) {
            el.timerLabel.textContent = "のこり時間";
        } else {
            el.timerLabel.textContent = "今回の経過時間";
        }
    } else {
        el.timerLabel.classList.remove('overtime');
        el.currentTimer.classList.remove('active', 'warning', 'overtime');
        if (el.timerBox) el.timerBox.classList.add('editable');
        if (el.timerInputWrapper) el.timerInputWrapper.style.display = 'none';
        if (el.currentTimer) el.currentTimer.style.display = 'block';
        el.presetBtns.forEach(b => b.disabled = false);

        // 停止中は「時間設定」と表示し、セット値（なければ00:00）を表示
        el.timerLabel.textContent = "時間設定";
        el.currentTimer.textContent = state.presetMinutes > 0 ? formatDuration(state.presetMinutes * 60) : '00:00';
    }

    updatePresetUI();
    renderLogs();

    updateTotals();
    if (el.lastAction) {
        el.lastAction.textContent = state.lastAction || "前回の操作: なし";
    }
}

// 当日合計と残り休憩時間の表示更新
function updateTotals() {
    let currentTotalSeconds = state.totalSeconds;
    if (state.isBreak && state.startTime) {
        const elapsedSeconds = Math.floor((Date.now() - state.startTime) / 1000);
        currentTotalSeconds += normalizeBreakSeconds(elapsedSeconds);
    }

    const currentTotalMinutes = Math.floor(currentTotalSeconds / 60);
    const requiredMinutes = settings.requiredMinutes || 60;
    const remainingMinutes = requiredMinutes - currentTotalMinutes;

    if (el.totalMinutes) {
        el.totalMinutes.textContent = currentTotalMinutes;
    }

    if (el.remainingMinutes) {
        if (remainingMinutes <= 0) {
            el.remainingMinutes.textContent = "達成";
            if (el.remainingMinutes.parentElement) {
                el.remainingMinutes.parentElement.classList.add('achieved');
            }
            if (el.remainingUnit) {
                el.remainingUnit.style.display = 'none';
            }
        } else {
            el.remainingMinutes.textContent = remainingMinutes;
            if (el.remainingMinutes.parentElement) {
                el.remainingMinutes.parentElement.classList.remove('achieved');
            }
            if (el.remainingUnit) {
                el.remainingUnit.style.display = 'inline';
            }
        }
    }
}

// 時間設定ボックスのカスタム入力操作
function openCustomTimeInput() {
    if (state.isBreak) return;
    el.currentTimer.style.display = 'none';
    el.timerInputWrapper.style.display = 'flex';
    el.inputCustomMinutes.value = state.presetMinutes > 0 ? state.presetMinutes : '';
    el.inputCustomMinutes.focus();
}

function confirmCustomMinutes() {
    const val = parseInt(el.inputCustomMinutes.value, 10);
    if (isNaN(val) || val <= 0) {
        state.presetMinutes = 0;
    } else {
        state.presetMinutes = Math.min(val, 300);
    }
    el.timerInputWrapper.style.display = 'none';
    el.currentTimer.style.display = 'block';
    updateDisplay();
}

function updatePresetUI() {
    el.presetBtns.forEach(btn => {
        if (parseInt(btn.dataset.minutes) === state.presetMinutes) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

function renderLogs() {
    const activeBreak = (state.isBreak && state.startTime)
        ? { startAt: formatTime(new Date(state.startTime)), preset: state.presetMinutes }
        : null;
    renderLogListToElement(el.logList, state.logs, '本日の休憩データはありません', true, activeBreak);
    if (el.logList && activeBreak) {
        el.logList.scrollTop = el.logList.scrollHeight;
    }
}

function renderLogListToElement(container, logs, emptyMessage, isInteractive = false, activeBreak = null) {
    if (!container) return;
    container.innerHTML = '';

    if ((!logs || logs.length === 0) && !activeBreak) {
        const empty = document.createElement('div');
        empty.className = 'empty-log';
        empty.textContent = emptyMessage || '休憩データはありません';
        container.appendChild(empty);
        return;
    }

    // 時間の昇順（古い順）に整列
    const sortedLogs = [...logs].sort((a, b) => (a.id || 0) - (b.id || 0));

    sortedLogs.forEach(log => {
        const div = document.createElement('div');
        div.className = 'log-item';
        if (isInteractive) {
            div.classList.add('clickable');
            div.title = 'タップして押し間違いを修正';
            div.onclick = () => openEditLogModal(log);
        }

        const minutes = log.minutes !== undefined ? log.minutes : Math.floor((log.finalSeconds || 0) / 60);
        const endAt = log.endAt || '--:--';
        // 00:00‐00:00（00分）形式
        const displayText = `${log.startAt}‐${endAt}（${minutes}分）`;

        div.innerHTML = `
            <span class="log-time-range">${displayText}</span>
            ${log.preset > 0 ? `<span class="log-preset-badge">セット${log.preset}分</span>` : ''}
        `;
        container.appendChild(div);
    });

    // 計測中の休憩を「11:00‐」形式で末尾に追加表示
    if (activeBreak) {
        const div = document.createElement('div');
        div.className = 'log-item log-item-active';
        div.innerHTML = `
            <span class="log-time-range">${activeBreak.startAt}‐</span>
            ${activeBreak.preset > 0 ? `<span class="log-preset-badge">セット${activeBreak.preset}分</span>` : ''}
        `;
        container.appendChild(div);
    }
}

function renderHistoryForDate(selectedDateKey) {
    if (!selectedDateKey) return;
    const history = getDailyHistory();
    const dayData = history[selectedDateKey];
    const todayKey = getDateKey(new Date());

    if (dayData && dayData.logs && dayData.logs.length > 0) {
        el.historyTotalMinutes.textContent = Math.floor((dayData.totalSeconds || 0) / 60);
        renderLogListToElement(el.historyLogList, dayData.logs, 'この日の休憩データはありません');
    } else if (selectedDateKey === todayKey && state.logs.length > 0) {
        // 当日データが未同期の場合のフォールバック
        el.historyTotalMinutes.textContent = Math.floor(state.totalSeconds / 60);
        renderLogListToElement(el.historyLogList, state.logs, 'この日の休憩データはありません');
    } else {
        el.historyTotalMinutes.textContent = '0';
        renderLogListToElement(el.historyLogList, [], 'この日の休憩データはありません');
    }
}

// --- 監査ログ（削除操作の記録） ---
const AUDIT_LOG_KEY = 'break_timer_audit_logs';

function getAuditLogs() {
    const saved = localStorage.getItem(AUDIT_LOG_KEY);
    if (!saved) return [];
    try {
        return JSON.parse(saved);
    } catch (e) {
        console.error("Failed to parse audit logs", e);
        return [];
    }
}

function addAuditLog(actionText) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const h = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const timestamp = `${y}/${m}/${d} ${h}:${min}`;
    const logEntry = `${timestamp} ${actionText}`;

    const logs = getAuditLogs();
    logs.unshift(logEntry); // 最新順
    if (logs.length > 50) logs.length = 50; // 最大50件保持
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(logs));
}

function renderAuditLogs() {
    if (!el.auditLogList) return;
    el.auditLogList.innerHTML = '';
    const logs = getAuditLogs();

    if (logs.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-log';
        empty.textContent = '削除操作の記録はありません';
        el.auditLogList.appendChild(empty);
        return;
    }

    logs.forEach(text => {
        const div = document.createElement('div');
        div.className = 'audit-log-item';
        div.textContent = text;
        el.auditLogList.appendChild(div);
    });
}

// --- テーマ設定（ダークモード切り替え） ---
function applyTheme(isDark) {
    document.documentElement.classList.toggle('dark-mode', isDark);
    document.body.classList.toggle('dark-mode', isDark);
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#0d0d0d' : '#f8fafc');
    }
}

function initTheme() {
    const isDark = localStorage.getItem('break_timer_theme') === 'dark';
    applyTheme(isDark);
}

function toggleDarkMode() {
    const isDark = !document.body.classList.contains('dark-mode');
    applyTheme(isDark);
    localStorage.setItem('break_timer_theme', isDark ? 'dark' : 'light');
}

// --- 老眼モード（文字拡大）制御 ---
function initRouganMode() {
    const isRougan = localStorage.getItem('break_timer_rougan_mode') === 'true';
    applyRouganMode(isRougan);
}

function toggleRouganMode() {
    const current = el.guideModal ? el.guideModal.classList.contains('rougan-mode') : false;
    const next = !current;
    applyRouganMode(next);
    localStorage.setItem('break_timer_rougan_mode', next ? 'true' : 'false');
}

function applyRouganMode(enable) {
    if (el.guideModal) {
        el.guideModal.classList.toggle('rougan-mode', enable);
    }
    if (el.androidGuideModal) {
        el.androidGuideModal.classList.toggle('rougan-mode', enable);
    }
    if (el.btnToggleRougan) {
        el.btnToggleRougan.classList.toggle('active', enable);
        el.btnToggleRougan.textContent = enable ? '🤓ｽｯ…' : '😩老眼鏡';
    }
}

// --- ユーティリティ ---

function formatTime(date) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatDuration(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// 1回の休憩秒数を正規化（端数が30秒未満なら切り捨て、30秒以上はそのまま）
function normalizeBreakSeconds(elapsedSeconds) {
    if (!elapsedSeconds || elapsedSeconds < 30) return 0;
    return (elapsedSeconds % 60) < 30
        ? Math.floor(elapsedSeconds / 60) * 60
        : elapsedSeconds;
}

// --- ハンバーガーメニュー（右スライドイン・ドロワー）制御 ---
function openSideDrawer() {
    if (el.sideDrawerOverlay) {
        el.sideDrawerOverlay.classList.add('active');
        el.sideDrawerOverlay.setAttribute('aria-hidden', 'false');
    }
    if (el.btnMenuOpen) {
        el.btnMenuOpen.setAttribute('aria-expanded', 'true');
    }
}

function closeSideDrawer() {
    if (el.sideDrawerOverlay) {
        el.sideDrawerOverlay.classList.remove('active');
        el.sideDrawerOverlay.setAttribute('aria-hidden', 'true');
    }
    if (el.btnMenuOpen) {
        el.btnMenuOpen.setAttribute('aria-expanded', 'false');
    }
}

// --- ユーザー設定（勤務モード・必要休憩時間） ---
function initSettings() {
    const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed.shiftMode === 'day' || parsed.shiftMode === 'night') {
                settings.shiftMode = parsed.shiftMode;
            }
            if (parsed.requiredMinutes === 45 || parsed.requiredMinutes === 60) {
                settings.requiredMinutes = parsed.requiredMinutes;
            }
            if (parsed.notifications && typeof parsed.notifications === 'object') {
                Object.keys(settings.notifications).forEach(key => {
                    if (typeof parsed.notifications[key] === 'boolean') {
                        settings.notifications[key] = parsed.notifications[key];
                    }
                });
            }
        } catch (e) {
            console.error("Failed to parse settings", e);
        }
    }
    // 通知チェックボックスのイベント登録
    document.querySelectorAll('.setting-notify-checkbox').forEach(cb => {
        cb.addEventListener('change', (e) => {
            const key = e.target.dataset.notify;
            if (key && key in settings.notifications) {
                settings.notifications[key] = e.target.checked;
                saveSettings();
            }
        });
    });
    updateSettingsUI();
}

function saveSettings() {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

function updateSettingsUI() {
    if (el.settingOptionBtns && el.settingOptionBtns.length > 0) {
        el.settingOptionBtns.forEach(btn => {
            const key = btn.dataset.setting;
            const val = btn.dataset.value;
            const isActive = (key === 'shiftMode' && val === settings.shiftMode)
                || (key === 'requiredMinutes' && Number(val) === settings.requiredMinutes);
            btn.classList.toggle('active', isActive);
        });
    }
    if (el.shiftModeHint) {
        el.shiftModeHint.textContent = settings.shiftMode === 'night'
            ? '昼12:00で日付を切り替えます（0時またぎ対応）'
            : '0:00で日付を切り替えます';
    }
    document.querySelectorAll('.setting-notify-checkbox').forEach(cb => {
        const key = cb.dataset.notify;
        if (key && key in settings.notifications) {
            cb.checked = settings.notifications[key];
        }
    });
}

// 日付キー生成 (YYYY-MM-DD) ※夜勤モード時は昼12:00を日付の区切りとする
function getDateKey(date) {
    const d = date instanceof Date ? new Date(date.getTime()) : new Date(date);
    if (settings.shiftMode === 'night' && d.getHours() < 12) {
        d.setDate(d.getDate() - 1);
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

// 日別履歴の取得
function getDailyHistory() {
    const saved = localStorage.getItem('break_timer_daily_history');
    if (!saved) return {};
    try {
        return JSON.parse(saved);
    } catch (e) {
        console.error("Failed to parse daily history", e);
        return {};
    }
}

// 日別履歴の保存
function saveDailyHistory(history) {
    localStorage.setItem('break_timer_daily_history', JSON.stringify(history));
}

// 特定日付のデータを保存
function saveDayData(dateKey, totalSeconds, logs) {
    const history = getDailyHistory();
    history[dateKey] = {
        dateKey,
        totalSeconds: totalSeconds || 0,
        logs: logs || []
    };
    saveDailyHistory(history);
}

// 特定日付のデータを削除
function deleteDayData(dateKey) {
    const history = getDailyHistory();
    if (history[dateKey]) {
        delete history[dateKey];
        saveDailyHistory(history);
    }
}

function loadState() {
    const saved = localStorage.getItem('break_timer_v2_state');
    const today = new Date();
    const todayKey = getDateKey(today);

    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            const lastUpdate = parsed.lastUpdateTime ? new Date(parsed.lastUpdateTime) : new Date();
            const lastUpdateKey = getDateKey(lastUpdate);

            // 日付が変わっていたら前日データを保存して当日のタイマーをリセット
            if (lastUpdateKey !== todayKey) {
                if (parsed.logs && parsed.logs.length > 0) {
                    saveDayData(lastUpdateKey, parsed.totalSeconds || 0, parsed.logs);
                }
                if (parsed.activeNotificationIds && parsed.activeNotificationIds.length > 0) {
                    cancelNotifications(parsed.activeNotificationIds);
                }
                state.logs = [];
                state.totalSeconds = 0;
                state.presetMinutes = 0;
                state.isBreak = false;
                state.startTime = null;
                state.activeNotificationIds = [];
                state.lastAction = "前日のデータを保存しました";
            } else {
                state = { ...state, ...parsed };
            }
        } catch (e) {
            console.error("Failed to parse state", e);
        }
    }

    // 当日の日別履歴があれば状態に反映
    const history = getDailyHistory();
    if (history[todayKey] && state.logs.length === 0 && history[todayKey].logs.length > 0) {
        state.logs = history[todayKey].logs;
        state.totalSeconds = history[todayKey].totalSeconds;
    }
}

function saveState() {
    state.lastUpdateTime = Date.now();
    localStorage.setItem('break_timer_v2_state', JSON.stringify(state));
}

// --- OneSignal Push Notification (Cloudflare Pages Functions 経由) ---

async function scheduleNotifications(minutes, targetRemainingSeconds = 0, requiredMinutes = 60, notificationSettings = null) {
    return new Promise((resolve) => {
        window.OneSignalDeferred = window.OneSignalDeferred || [];
        window.OneSignalDeferred.push(async function (OneSignal) {
            try {
                const subscriptionId = OneSignal.User.PushSubscription.id;
                if (!subscriptionId) {
                    console.warn("OneSignalの購読IDがありません。プッシュ通知が許可されていない可能性があります。");
                    return resolve([]);
                }

                const res = await fetch("/api/notify", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json; charset=utf-8"
                    },
                    body: JSON.stringify({
                        action: "schedule",
                        subscriptionId: subscriptionId,
                        minutes: minutes,
                        targetRemainingSeconds: targetRemainingSeconds,
                        requiredMinutes: requiredMinutes,
                        notificationSettings: notificationSettings || settings.notifications
                    })
                });

                const data = await res.json();
                if (data && data.scheduledIds) {
                    console.log("スケジュールされた通知ID:", data.scheduledIds);
                    resolve(data.scheduledIds);
                } else {
                    resolve([]);
                }
            } catch (e) {
                console.error("通知の予約に失敗しました:", e);
                resolve([]);
            }
        });
    });
}

async function cancelNotifications(notificationIds) {
    if (!notificationIds || notificationIds.length === 0) return;
    try {
        const res = await fetch("/api/notify", {
            method: "POST",
            keepalive: true,
            headers: {
                "Content-Type": "application/json; charset=utf-8"
            },
            body: JSON.stringify({
                action: "cancel",
                notificationIds: notificationIds
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
            console.warn("通知キャンセルに一部失敗しました:", data);
        } else {
            console.log("予約済み通知をすべてキャンセルしました:", data.cancelledIds || notificationIds);
        }
    } catch (e) {
        console.error("通知キャンセルに失敗しました:", e);
    }
}

async function handleTestNotification() {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

    // 1. iPhoneかつSafariブラウザ単体で開いている場合
    if (isIOS && !isStandalone) {
        alert("【iPhoneをご利用の場合】\nAppleの仕様により、Safariのタブ内では通知を許可・受信することができません。\n\n画面下の共有ボタン（□↑）から「ホーム画面に追加」を行い、ホーム画面にできたアイコンからアプリを開いて通知テストをお試しください。");
        return;
    }

    // 2. スクリプト読み込みエラー・初期化エラーの確認
    if (window.__oneSignalScriptError) {
        alert("【通信エラー】\nOneSignalのSDK（cdn.onesignal.com）が読み込めませんでした。\n広告ブロッカーやネットワーク制限をご確認ください。");
        return;
    }
    if (window.__oneSignalInitError) {
        alert("【OneSignal初期化エラー】\n" + window.__oneSignalInitError + "\n\n※OneSignal管理画面のサイトURLと現在のアクセスURL（" + location.origin + "）が一致しているかご確認ください。");
        return;
    }

    // 3. プライベートブラウズまたは非対応環境のチェック
    if (!('Notification' in window) && !window.OneSignalDeferred) {
        alert("【通知機能が利用できません】\nお使いの環境ではプッシュ通知がサポートされていないか、プライベートブラウズ（シークレットモード）で開かれています。\n\n通常のブラウザで開き直してご利用ください。");
        return;
    }

    // タイムアウト監視（OneSignalDeferredが反応しない場合に無反応を防ぐ）
    let handled = false;
    const timeoutId = setTimeout(() => {
        if (!handled) {
            alert("【応答タイムアウト】\nOneSignal SDKの初期化が完了していません。\n・現在のURL: " + location.origin + "\n・Notification対応: " + ('Notification' in window) + "\n・ServiceWorker状態: " + ('serviceWorker' in navigator) + "\n\nアプリを再起動するか、キャッシュを消去して再度お試しください。");
        }
    }, 3500);

    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(async function (OneSignal) {
        handled = true;
        clearTimeout(timeoutId);
        try {
            if (window.__oneSignalInitError) {
                alert("【OneSignal初期化エラー】\n" + window.__oneSignalInitError + "\n\nアクセスURL: " + location.origin);
                return;
            }

            if (OneSignal.Notifications && typeof OneSignal.Notifications.isPushSupported === 'function' && !OneSignal.Notifications.isPushSupported()) {
                alert("【非対応環境】\nこのブラウザまたはモードではWebプッシュ通知がサポートされていません。\n現在のURL: " + location.origin);
                return;
            }

            const permNative = OneSignal.Notifications?.permissionNative || (typeof Notification !== 'undefined' ? Notification.permission : 'unknown');
            if (permNative === 'denied') {
                alert("【通知がブロックされています】\nブラウザまたは端末の設定で通知が「拒否」になっています。\n端末の「設定 ＞ 通知 ＞ 休憩タイマーPro（またはブラウザ）」から通知を許可してください。");
                return;
            }

            const withTimeout = (promise, ms) => Promise.race([
                promise,
                new Promise((resolve) => setTimeout(() => resolve('timeout'), ms))
            ]);

            // スライドダウンソフトプロンプト、またはブラウザ標準の許可を要求
            try {
                if (OneSignal.Slidedown && permNative === 'default') {
                    await withTimeout(OneSignal.Slidedown.promptPush({ force: true }), 4000);
                }
            } catch (pErr) {
                console.warn("Slidedown prompt failed, trying native permission:", pErr);
            }

            if (OneSignal.Notifications && OneSignal.Notifications.permissionNative === "default") {
                await withTimeout(OneSignal.Notifications.requestPermission(), 4000);
            }

            // 購読IDの取得（反映まで待機）
            let subscriptionId = OneSignal.User?.PushSubscription?.id;
            if (!subscriptionId) {
                for (let i = 0; i < 8; i++) {
                    await new Promise(r => setTimeout(r, 600));
                    subscriptionId = OneSignal.User?.PushSubscription?.id;
                    if (subscriptionId) break;
                }
            }

            if (!subscriptionId) {
                const swRegs = ('serviceWorker' in navigator) ? await navigator.serviceWorker.getRegistrations() : [];
                const swUrls = swRegs.map(r => r.active?.scriptURL || 'installing').join(', ');
                alert("通知の購読IDが取得できませんでした。\n・通知状態: " + (OneSignal.Notifications?.permissionNative || 'unknown') + "\n・SW: " + (swUrls || 'なし') + "\n・URL: " + location.origin + "\n\n画面に表示される通知確認で「許可」を押してください。");
                return;
            }

            const res = await fetch("/api/notify", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json; charset=utf-8"
                },
                body: JSON.stringify({
                    action: "test",
                    subscriptionId: subscriptionId
                })
            });

            if (res.ok) {
                alert("テスト通知を射出しました！\n数秒以内に通知が届くか確認してください。");
            } else {
                const err = await res.json().catch(() => ({}));
                console.error("送信エラー:", err);
                if (err.error && err.error.includes("ONESIGNAL_REST_API_KEY")) {
                    alert("【Cloudflare設定エラー】\nCloudflare Pagesの環境変数に「ONESIGNAL_REST_API_KEY」が設定されていません。\nCloudflareのダッシュボードで設定してください。");
                } else {
                    alert("送信エラー (" + res.status + "): " + JSON.stringify(err));
                }
            }
        } catch (e) {
            console.error("テスト通知エラー:", e);
            alert("通知処理中にエラーが発生しました: " + (e.message || e));
        }
    });
}

// --- ライジングPWAインストール誘導バナー制御 ---
function initPwaInstallBanner() {
    const banner = document.getElementById('pwa-install-banner');
    if (!banner) return;

    // 1. スタンドアロン判定（PWA実行時は一切表示しない）
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches
        || window.navigator.standalone === true
        || document.referrer.includes('android-app://');
    if (isStandalone) return;

    // 2. セッション中に閉じられたかチェック
    if (sessionStorage.getItem('pwa_banner_dismissed') === 'true') {
        return;
    }

    const btnClose = document.getElementById('btn-close-pwa-banner');
    const androidAction = document.getElementById('pwa-android-action');
    const iosAction = document.getElementById('pwa-ios-action');
    const fallbackAction = document.getElementById('pwa-fallback-action');
    const btnInstall = document.getElementById('btn-pwa-install');
    const btnDismissAndroid = document.getElementById('btn-pwa-dismiss-android');
    const btnDismissIos = document.getElementById('btn-pwa-dismiss-ios');
    const btnDismissFallback = document.getElementById('btn-pwa-dismiss-fallback');
    const btnInstallFallback = document.getElementById('btn-pwa-install-fallback');

    let deferredPrompt = null;
    let bannerShown = false;

    // iOSバージョンおよびブラウザの判定
    const getIOSDetails = () => {
        const ua = navigator.userAgent;
        const match = ua.match(/OS (\d+)_?(\d+)?/);
        const major = match && match[1] ? parseInt(match[1], 10) : 0;
        const minor = match && match[2] ? parseInt(match[2], 10) : 0;
        const isChrome = /CriOS/.test(ua);
        return { major, minor, isChrome };
    };

    // iOS手順HTMLの動的生成
    const renderIOSGuide = () => {
        const iosContainer = document.getElementById('pwa-ios-content');
        if (!iosContainer) return;

        const { isChrome } = getIOSDetails();
        const shareIconSvg = `<span class="ios-share-badge"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg></span>`;

        if (isChrome) {
            iosContainer.innerHTML = `
                <div class="pwa-ios-instructions">
                    <div class="pwa-ios-header">
                        <span>📱 Chrome for iOS 追加手順</span>
                    </div>
                    <ul class="pwa-ios-steps">
                        <li><span class="step-badge">1</span> <div>画面右上の共有アイコン（または「…」）をタップ</div></li>
                        <li><span class="step-badge">2</span> <div>メニューから <strong>「ホーム画面に追加」</strong> を選択</div></li>
                        <li><span class="step-badge">3</span> <div>右上の <strong>「追加」</strong> をタップ（※Safari推奨）</div></li>
                    </ul>
                </div>
            `;
            return;
        }

        iosContainer.innerHTML = `
            <div class="pwa-ios-instructions">
                <div class="pwa-ios-header">
                    <span>📱 iPhone / iOS ホーム画面追加手順</span>
                </div>
                <ul class="pwa-ios-steps">
                    <li><span class="step-badge">1</span> <div>画面下のアドレスバー左側 <strong>「三」</strong>（メニュー）をタップ</div></li>
                    <li><span class="step-badge">2</span> <div>メニュー内の ${shareIconSvg} <strong>「共有」</strong> をタップ</div></li>
                    <li><span class="step-badge">3</span> <div>共有画面で <strong>「表示を増やす」</strong> をタップ（または下へスクロール）</div></li>
                    <li><span class="step-badge">4</span> <div><strong>「ホーム画面に追加」</strong> を選択し、右上の「追加」で完了！</div></li>
                </ul>
                <div class="pwa-ios-note">
                    ※画面下に最初から共有ボタン（四角に上矢印）が出ている機種は、直接ステップ2へお進みください。
                </div>
            </div>
            <div class="ios-pointer-hint">
                👇 画面下アドレスバーの「 三 」をタップ！
            </div>
        `;
    };
    window.renderPwaIosGuide = renderIOSGuide;

    // バナー表示処理（ライジングアニメーション）
    const showBanner = (type) => {
        if (bannerShown || sessionStorage.getItem('pwa_banner_dismissed') === 'true') return;
        bannerShown = true;

        if (type === 'android') {
            if (androidAction) androidAction.style.display = 'flex';
            if (iosAction) iosAction.style.display = 'none';
            if (fallbackAction) fallbackAction.style.display = 'none';
        } else if (type === 'ios') {
            renderIOSGuide();
            if (iosAction) iosAction.style.display = 'flex';
            if (androidAction) androidAction.style.display = 'none';
            if (fallbackAction) fallbackAction.style.display = 'none';
        } else {
            if (fallbackAction) fallbackAction.style.display = 'flex';
            if (androidAction) androidAction.style.display = 'none';
            if (iosAction) iosAction.style.display = 'none';
        }

        // ページ読み込み後、約1.8秒後にヌルっと下から出現
        setTimeout(() => {
            banner.classList.add('show');
            banner.setAttribute('aria-hidden', 'false');
        }, 1800);
    };

    // バナー閉じる処理
    const dismissBanner = () => {
        banner.classList.remove('show');
        banner.setAttribute('aria-hidden', 'true');
        sessionStorage.setItem('pwa_banner_dismissed', 'true');
    };

    if (btnClose) btnClose.onclick = dismissBanner;
    if (btnDismissAndroid) btnDismissAndroid.onclick = dismissBanner;
    if (btnDismissIos) btnDismissIos.onclick = dismissBanner;
    if (btnDismissFallback) btnDismissFallback.onclick = dismissBanner;

    // Android / Chrome: beforeinstallprompt イベントを捕捉
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        showBanner('android');
    });

    // Android インストールボタン押下時（ワンタップでOSネイティブのインストールダイアログを起動）
    if (btnInstall) {
        btnInstall.onclick = async () => {
            if (deferredPrompt) {
                // OSネイティブダイアログを起動
                deferredPrompt.prompt();
                const choiceResult = await deferredPrompt.userChoice;
                if (choiceResult.outcome === 'accepted') {
                    dismissBanner();
                }
                deferredPrompt = null;
            } else {
                alert('ブラウザのメニュー（右上 ⋮）から「ホーム画面に追加」または「アプリをインストール」を選択してください。');
                dismissBanner();
            }
        };
    }

    if (btnInstallFallback) {
        btnInstallFallback.onclick = () => {
            alert('ブラウザのメニューから「ホーム画面に追加」または「アプリをインストール」を選択してください。');
            dismissBanner();
        };
    }

    // iOS端末判定（Safari等）
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
    if (isIOS) {
        showBanner('ios');
    } else {
        // beforeinstallprompt が発火しなかった場合（PC等）のフォールバック
        setTimeout(() => {
            if (!deferredPrompt && !isStandalone && sessionStorage.getItem('pwa_banner_dismissed') !== 'true') {
                showBanner('fallback');
            }
        }, 3000);
    }
}

