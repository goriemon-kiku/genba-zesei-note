// URL の「?id=○○」から、どの現場かを取り出す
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
  document.getElementById("delete-button").addEventListener("click", deleteProject);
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

init();