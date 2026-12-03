// URL の「?id=○○」から、どの現場かを取り出す
const STATUS_CLASS = { "未対応": "todo", "対応中": "doing", "完了": "done" };
const projectId = new URLSearchParams(location.search).get("id");
const message = document.getElementById("message");

async function init() {
  const user = await requireLogin();
  if (!user) return;

  if (!projectId) {
    message.textContent = "現場が指定されていません。";
    return;
  }

 loadProject();
  loadIssues();  // ★追加：この現場の指摘を読み込む
  document.getElementById("delete-button").addEventListener("click", deleteProject);
  document.getElementById("issue-form").addEventListener("submit", addIssue);  // ★追加
}

// 現場を1件だけ取ってきて表示する（Read）
async function loadProject() {
  const { data, error } = await db
    .from("projects")
    .select("*")
    .eq("id", projectId)  // id が一致する行だけ
    .single();            // 1件だけ受け取る

  if (error) {
    document.getElementById("project-name").textContent = "現場が見つかりません";
    message.textContent = "読み込みに失敗しました：" + error.message;
    return;
  }

  document.getElementById("project-name").textContent = data.name;
  document.getElementById("project-address").textContent = data.address || "住所なし";
  document.getElementById("edit-link").href = "project-form.html?id=" + data.id;
}

// 削除ボタンが押されたら、確認してから消す（Delete）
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

// ★追加：この現場の指摘を一覧で表示する（Read）
async function loadIssues() {
  const list = document.getElementById("issue-list");

  const { data, error } = await db
    .from("issues")
    .select("*")
    .eq("project_id", projectId)  // この現場の指摘だけ
    .order("created_at");

  if (error) {
    list.textContent = "指摘の読み込みに失敗しました：" + error.message;
    return;
  }
  if (data.length === 0) {
    list.textContent = "まだ指摘はありません。";
    return;
  }

  list.innerHTML = "";
    data.forEach((issue) => {
    const li = document.createElement("li");
        li.className = "issue " + STATUS_CLASS[issue.status];

    // 指摘の中身（文字）
    const text = document.createElement("span");
    text.textContent =
      "【" + issue.status + "】" + issue.title +
      "（場所：" + (issue.place || "なし") +
      "／担当：" + (issue.assignee || "なし") +
      "／期限：" + (issue.due_date || "なし") + "）";
    li.appendChild(text);

    // ステータスのボタンを3つ作る
    ["未対応", "対応中", "完了"].forEach((status) => {
      const button = document.createElement("button");
      button.textContent = status;
      button.disabled = issue.status === status;  // 今の状態のボタンは押せなくする
      button.addEventListener("click", () => changeStatus(issue.id, status));
      li.appendChild(button);
    });

    // 削除ボタン
    const deleteButton = document.createElement("button");
    deleteButton.textContent = "削除";
        deleteButton.className = "danger";
    deleteButton.addEventListener("click", () => deleteIssue(issue.id));
    li.appendChild(deleteButton);

    list.appendChild(li);
  });
  }

// ★追加：指摘を登録する（Create）
async function addIssue(event) {
  event.preventDefault();

  const { error } = await db
    .from("issues")
    .insert({
      project_id: projectId,  // どの現場の指摘か
      title: document.getElementById("issue-title").value.trim(),
      detail: document.getElementById("issue-detail").value.trim(),
      place: document.getElementById("issue-place").value.trim(),
      assignee: document.getElementById("issue-assignee").value.trim(),
      due_date: document.getElementById("issue-due").value || null  // 空なら「なし」
    });

  if (error) {
    message.textContent = "指摘を登録できませんでした：" + error.message;
    return;
  }

  document.getElementById("issue-form").reset();  // 入力欄を空に戻す
  loadIssues();                                    // 一覧を読み込み直す
}

// ステータスを変える（Update）
async function changeStatus(issueId, status) {
  const { error } = await db
    .from("issues")
    .update({ status: status, updated_at: new Date().toISOString() })  // 状態と更新日時を書き換える
    .eq("id", issueId);                                                // この指摘だけ

  if (error) {
    message.textContent = "状態を変更できませんでした：" + error.message;
    return;
  }
  loadIssues();  // 一覧を読み直す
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