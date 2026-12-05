const STATUS_CLASS = { "未対応": "todo", "対応中": "doing", "完了": "done" };

// URL の「?id=○○」から、どの現場かを取り出す
const projectId = new URLSearchParams(location.search).get("id");
const message = document.getElementById("message");

// ★今どの指摘を編集中か（null なら新規登録）
let editingIssueId = null;
// 今の絞り込み（最初は「すべて」）
let currentFilter = "すべて";

async function init() {
    const user = await requireLogin();
    if (!user) return;

    if (!projectId) {
        message.textContent = "現場が指定されていません。";
        return;
    }

    loadProject();
    loadIssues();
    setupFilter();   
    document.getElementById("delete-button").addEventListener("click", deleteProject);
    document.getElementById("issue-form").addEventListener("submit", saveIssue);       // ★名前を変更
    document.getElementById("cancel-edit").addEventListener("click", resetIssueForm);  // ★追加
}

// 現場を1件だけ取ってきて表示する（Read）
async function loadProject() {
    const { data, error } = await db
        .from("projects")
        .select("*")
        .eq("id", projectId)
        .single();

    if (error) {
        document.getElementById("project-name").textContent = "現場が見つかりません";
        message.textContent = "読み込みに失敗しました：" + error.message;
        return;
    }

    document.getElementById("project-name").textContent = data.name;
    document.getElementById("project-address").textContent = data.address || "住所なし";
    document.getElementById("edit-link").href = "project-form.html?id=" + data.id;
}

// 現場を削除する（Delete）
async function deleteProject() {
    if (!confirm("この現場を削除します。よろしいですか？")) return;

    const { error } = await db
        .from("projects")
        .delete()
        .eq("id", projectId);

    if (error) {
        message.textContent = "削除できませんでした：" + error.message;
        return;
    }

    location.href = "index.html";
}

// この現場の指摘を一覧で表示する（Read）
async function loadIssues() {
    const list = document.getElementById("issue-list");

    let query = db
        .from("issues")
        .select("*")
        .eq("project_id", projectId)
        .order("created_at");

    if (currentFilter !== "すべて") {
        query = query.eq("status", currentFilter);  // 選んだ状態だけに絞る
    }

    const { data, error } = await query;

    if (error) {
        list.textContent = "指摘の読み込みに失敗しました：" + error.message;
        return;
    }
    if (data.length === 0) {
        list.textContent = currentFilter === "すべて"
            ? "まだ指摘はありません。"
            : "「" + currentFilter + "」の指摘はありません。";
        return;
    }

    const today = new Date().toLocaleDateString("sv-SE");  // 今日の日付（例："2026-12-03"）
    list.innerHTML = "";
    data.forEach((issue) => {
        const li = document.createElement("li");
        li.className = "issue " + STATUS_CLASS[issue.status];
        const isOverdue = issue.due_date && issue.due_date < today && issue.status !== "完了";
        if (isOverdue) li.classList.add("overdue");

        // 指摘の中身（文字）
        const text = document.createElement("span");
        text.textContent =
            "【" + issue.status + "】" + issue.title +
            "（場所：" + (issue.place || "なし") +
            "／担当：" + (issue.assignee || "なし") +
            "／期限：" + (issue.due_date || "なし") + "）" +
            (isOverdue ? "⚠ 期限切れ" : "");
        li.appendChild(text);

        // ★詳細・是正方法（書いてあるときだけ表示）
        if (issue.detail) {
            const detail = document.createElement("span");
            detail.className = "detail";
            detail.textContent = "詳細：" + issue.detail;
            li.appendChild(detail);
        }

        // ステータスのボタンを3つ作る
        ["未対応", "対応中", "完了"].forEach((status) => {
            const button = document.createElement("button");
            button.textContent = status;
            button.disabled = issue.status === status;
            button.addEventListener("click", () => changeStatus(issue.id, status));
            li.appendChild(button);
        });

        // ★編集ボタン
        const editButton = document.createElement("button");
        editButton.textContent = "編集";
        editButton.addEventListener("click", () => startEdit(issue));
        li.appendChild(editButton);

        // 削除ボタン
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "削除";
        deleteButton.className = "danger";
        deleteButton.addEventListener("click", () => deleteIssue(issue.id));
        li.appendChild(deleteButton);

        list.appendChild(li);
    });
}


// 絞り込みのボタンを押せるようにする
function setupFilter() {
    const buttons = document.querySelectorAll("#status-filter button");  // 4つのボタンをまとめてつかむ

    buttons.forEach((button) => {
        button.addEventListener("click", () => {
            currentFilter = button.dataset.status;               // 押されたボタンの data-status を読む
            buttons.forEach((b) => b.classList.remove("active")); // 全部のボタンから「選択中」の札を外す
            button.classList.add("active");                       // 押されたボタンだけに付ける
            loadIssues();                                         // 一覧を読み直す
        });
    });
}
// ★編集を始める：フォームにその指摘の内容を入れる
function startEdit(issue) {
    editingIssueId = issue.id;
    document.getElementById("issue-title").value = issue.title;
    document.getElementById("issue-detail").value = issue.detail || "";
    document.getElementById("issue-place").value = issue.place || "";
    document.getElementById("issue-assignee").value = issue.assignee || "";
    document.getElementById("issue-due").value = issue.due_date || "";

    document.getElementById("issue-submit").textContent = "更新する";
    document.getElementById("cancel-edit").hidden = false;
    document.getElementById("issue-form").scrollIntoView({ behavior: "smooth" });  // フォームまで画面を動かす
}

// ★フォームを「新規登録」の状態に戻す
function resetIssueForm() {
    editingIssueId = null;
    document.getElementById("issue-form").reset();
    document.getElementById("issue-submit").textContent = "指摘を登録";
    document.getElementById("cancel-edit").hidden = true;
}

// ★指摘を保存する：編集中なら更新（Update）、そうでなければ登録（Create）
async function saveIssue(event) {
    event.preventDefault();

    const values = {
        title: document.getElementById("issue-title").value.trim(),
        detail: document.getElementById("issue-detail").value.trim(),
        place: document.getElementById("issue-place").value.trim(),
        assignee: document.getElementById("issue-assignee").value.trim(),
        due_date: document.getElementById("issue-due").value || null
    };

    let result;
    if (editingIssueId) {
        values.updated_at = new Date().toISOString();
        result = await db.from("issues").update(values).eq("id", editingIssueId);
    } else {
        values.project_id = projectId;
        result = await db.from("issues").insert(values);
    }

    if (result.error) {
        message.textContent = "指摘を保存できませんでした：" + result.error.message;
        return;
    }

    message.textContent = "";
    resetIssueForm();
    loadIssues();
}

// ステータスを変える（Update）
async function changeStatus(issueId, status) {
    const { error } = await db
        .from("issues")
        .update({ status: status, updated_at: new Date().toISOString() })
        .eq("id", issueId);

    if (error) {
        message.textContent = "状態を変更できませんでした：" + error.message;
        return;
    }
    loadIssues();
}

// 指摘を削除する（Delete）
async function deleteIssue(issueId) {
    if (!confirm("この指摘を削除します。よろしいですか？")) return;

    const { error } = await db
        .from("issues")
        .delete()
        .eq("id", issueId);

    if (error) {
        message.textContent = "削除できませんでした：" + error.message;
        return;
    }
    loadIssues();
}

init();