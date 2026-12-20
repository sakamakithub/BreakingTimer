/**
 * Cloudflare Pages Functions
 * OneSignal REST API 中継エンドポイント
 * 
 * フロントエンドに秘密鍵を露出させず、サーバー側（環境変数）から安全にOneSignalを呼び出す
 */

export async function onRequestPost(context) {
    const { request, env } = context;
    // Cloudflare Pagesの環境変数から取得
    const rawApiKey = env.ONESIGNAL_REST_API_KEY || "";
    const apiKey = rawApiKey.trim();
    const appId = (env.ONESIGNAL_APP_ID || "c772b85b-cc1f-4933-a3ac-3b95bb4474e2").trim();

    if (!apiKey) {
        return new Response(JSON.stringify({ 
            error: "ONESIGNAL_REST_API_KEYが設定されていません。Cloudflare Pagesの環境変数を確認してください。" 
        }), {
            status: 500,
            headers: { "Content-Type": "application/json; charset=utf-8" }
        });
    }

    try {
        const body = await request.json();
        const { action } = body;

        // OneSignal v2 app keys: "Key os_v2_app_...", legacy keys: "Basic <key>"
        // Bearer or Key also accepted
        const authHeader = apiKey.startsWith("os_v2_app_") ? `Key ${apiKey}` : (apiKey.startsWith("Basic ") || apiKey.startsWith("Key ") ? apiKey : `Basic ${apiKey}`);
        const baseHeaders = {
            "Content-Type": "application/json; charset=utf-8",
            "Authorization": authHeader
        };

        // 1. 休憩タイマーの予約通知
        if (action === "schedule") {
            const { subscriptionId, minutes, targetRemainingSeconds, requiredMinutes, notificationSettings } = body;
            const notifConfig = notificationSettings || {};
            if (!subscriptionId) {
                return new Response(JSON.stringify({ error: "subscriptionIdが必要です" }), { 
                    status: 400,
                    headers: { "Content-Type": "application/json; charset=utf-8" }
                });
            }

            const scheduledIds = [];
            const notificationsToSend = [];

            if (minutes > 0) {
                // 指定時間タイマー
                if (notifConfig.exactEnd !== false) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩終了です、タイムカードを切って終了ボタンを押してください。", ja: "休憩終了です、タイムカードを切って終了ボタンを押してください。" },
                        headings: { en: "休憩終了", ja: "休憩終了" },
                        send_after: new Date(Date.now() + minutes * 60000).toUTCString()
                    });
                }

                if (minutes > 5 && notifConfig.before5min !== false) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩終了5分前です。戻る準備をしましょう。", ja: "休憩終了5分前です。戻る準備をしましょう。" },
                        headings: { en: "休憩終了の5分前", ja: "休憩終了の5分前" },
                        send_after: new Date(Date.now() + (minutes - 5) * 60000).toUTCString()
                    });
                }

                if (notifConfig.forgot10min !== false) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩予定時間から10分経過しました。休憩終了を押し忘れていませんか？", ja: "休憩予定時間から10分経過しました。休憩終了を押し忘れていませんか？" },
                        headings: { en: "休憩終了の押し忘れ確認", ja: "休憩終了の押し忘れ確認" },
                        send_after: new Date(Date.now() + (minutes + 10) * 60000).toUTCString()
                    });
                }
            } else {
                // カウントアップタイマー
                if (notifConfig.elapsed30min !== false) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩開始から30分が経過しました。", ja: "休憩開始から30分が経過しました。" },
                        headings: { en: "休憩経過通知", ja: "休憩経過通知" },
                        send_after: new Date(Date.now() + 30 * 60000).toUTCString()
                    });
                }
                if (notifConfig.elapsed45min === true) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩開始から45分が経過しました。", ja: "休憩開始から45分が経過しました。" },
                        headings: { en: "休憩経過通知", ja: "休憩経過通知" },
                        send_after: new Date(Date.now() + 45 * 60000).toUTCString()
                    });
                }
                if (notifConfig.elapsed60min === true) {
                    notificationsToSend.push({
                        app_id: appId,
                        include_subscription_ids: [subscriptionId],
                        contents: { en: "休憩開始から1時間が経過しました。", ja: "休憩開始から1時間が経過しました。" },
                        headings: { en: "休憩経過通知", ja: "休憩経過通知" },
                        send_after: new Date(Date.now() + 60 * 60000).toUTCString()
                    });
                }
            }

            // 合計休憩時間が法定（45分以上 / 60分以上）に達した時の通知
            if (notifConfig.totalRequired !== false && typeof targetRemainingSeconds === "number" && targetRemainingSeconds > 0) {
                const reqMin = requiredMinutes === 45 ? 45 : 60;
                const msg = `本日の合計休憩時間が${reqMin}分以上になりました！`;
                notificationsToSend.push({
                    app_id: appId,
                    include_subscription_ids: [subscriptionId],
                    contents: { en: msg, ja: msg },
                    headings: { en: "法定休憩達成", ja: "法定休憩達成" },
                    send_after: new Date(Date.now() + targetRemainingSeconds * 1000).toUTCString()
                });
            }

            const results = await Promise.all(notificationsToSend.map(async (payload) => {
                try {
                    const res = await fetch("https://api.onesignal.com/notifications", {
                        method: "POST",
                        headers: baseHeaders,
                        body: JSON.stringify(payload)
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data && data.id) {
                        return data.id;
                    }
                    console.error("予約通知送信失敗:", res.status, data);
                    return null;
                } catch (err) {
                    console.error("予約通知送信エラー:", err);
                    return null;
                }
            }));

            for (const id of results) {
                if (id) scheduledIds.push(id);
            }

            return new Response(JSON.stringify({ success: true, scheduledIds }), {
                headers: { "Content-Type": "application/json; charset=utf-8" }
            });
        }

        // 2. 予約済み通知のキャンセル
        if (action === "cancel") {
            const { notificationIds } = body;
            const cancelledIds = [];
            const failed = [];

            if (Array.isArray(notificationIds)) {
                const uniqueIds = [...new Set(notificationIds.filter(Boolean))];
                await Promise.all(uniqueIds.map(async (id) => {
                    try {
                        const res = await fetch(`https://api.onesignal.com/notifications/${encodeURIComponent(id)}?app_id=${encodeURIComponent(appId)}`, {
                            method: "DELETE",
                            headers: baseHeaders
                        });
                        const data = await res.json().catch(() => ({}));
                        if (res.ok) {
                            cancelledIds.push(id);
                        } else {
                            console.error("通知キャンセル失敗:", id, res.status, data);
                            failed.push({ id, status: res.status, error: data });
                        }
                    } catch (e) {
                        console.error("通知キャンセルエラー:", id, e);
                        failed.push({ id, error: e.message });
                    }
                }));
            }

            return new Response(JSON.stringify({
                success: failed.length === 0,
                cancelledIds,
                failed
            }), {
                headers: { "Content-Type": "application/json; charset=utf-8" }
            });
        }

        // 3. テスト通知
        if (action === "test") {
            const { subscriptionId, headingsText, contentsText } = body;
            if (!subscriptionId) {
                return new Response(JSON.stringify({ error: "subscriptionIdが必要です" }), { 
                    status: 400,
                    headers: { "Content-Type": "application/json; charset=utf-8" }
                });
            }

            const payload = {
                app_id: appId,
                include_subscription_ids: [subscriptionId],
                headings: { en: headingsText || "🔔 通知テスト", ja: headingsText || "🔔 通知テスト" },
                contents: { en: contentsText || "これはテスト通知です！正常に通信できています。", ja: contentsText || "これはテスト通知です！正常に通信できています。" }
            };

            const res = await fetch("https://api.onesignal.com/notifications", {
                method: "POST",
                headers: baseHeaders,
                body: JSON.stringify(payload)
            });
            const data = await res.json();

            return new Response(JSON.stringify({ success: res.ok, data }), {
                status: res.status,
                headers: { "Content-Type": "application/json; charset=utf-8" }
            });
        }

        return new Response(JSON.stringify({ error: "不明なアクションです" }), { 
            status: 400,
            headers: { "Content-Type": "application/json; charset=utf-8" }
        });
    } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { 
            status: 500,
            headers: { "Content-Type": "application/json; charset=utf-8" }
        });
    }
}
