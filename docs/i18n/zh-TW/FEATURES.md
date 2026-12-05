# bitGen Studio — 功能參考

bitGen Studio 是一款本地離線的 AI 影片與影像工作室：無需帳戶，不依賴雲端，任何資料都不會離開你的電腦。它驅動 ComfyUI 和本地模型（MiniMax H3、LTX 2.5 / 2.3、Wan 2.1 / 2.2、FLUX、SDXL、Qwen Image 等），並由本地 LLM 撰寫提示詞和劇本，同時把圍繞它們的一切集中在一個視窗中：用於電影和音樂影片的場景板、完整的時間軸編輯器、帶向量 / CAD / AI 工具的分層影像編輯器、參數化 3D 人體，以及連線 Blender、Daz Studio 和 Unreal Engine 5.8 的橋接。本參考按領域分組，列出了迄今為止的全部功能。

## 工作區

視窗、各個面板、應用外觀、專案及其包含的檔案。

### 視窗與選單列

- **一個視窗容納所有面板** — 左側面板（系統狀態與設定）、References、Assets、中央面板（Preview、Timeline、StoryBoard、Music、SFX、Image editor、ComfyUI、Prompt、Prompt chat、Console）、Queue 和 Gallery。 *Where:* 主視窗
- **選單列** — 新建專案、開啟、儲存、截圖、錄製、回收站、重設專案、設定以及彈出所有已載入的模型，全部排在同一行中；無論顯示哪些面板，位置都保持不變。 *Where:* 標題欄下方的一行。 *Since:* 2.382.1
- **在下拉式清單中搜尋** — 每個包含 8 項或以上的清單開啟時都帶有搜尋框：輸入文字即可篩選（先匹配詞首，再按順序匹配字母），用方向鍵和 Enter 選擇；直接按一個字母會開啟清單並開始搜尋。 *Where:* 所有下拉式清單；Settings > General > Dropdown lists。 *Since:* 2.478.0
- **狀態列面板按鈕** — 每個面板都有一個按鈕，面板在螢幕上（展開或摺疊）時按鈕亮起；點選一次隱藏面板，再點選一次重新顯示。 *Where:* 狀態列。 *Since:* 2.386.0
- **系統狀態** — 電腦的即時讀數，每塊顯示卡都有單獨的邊框和圖表（溫度、顯示記憶體）。 *Where:* 左側面板
- **功耗與時脈頻率** — 每塊顯示卡的功率（以瓦計，相對其上限）和時脈頻率、CPU 的時脈頻率（以及電腦提供時的功耗）、啟動以來消耗的電能。 *Where:* System stats。 *Since:* 2.517.0
- **任務消耗的電能** — 以 Wh / kWh 計（顯示卡 + 可讀取時的 CPU），以及平均和峰值功率，顯示在任務日誌、任務卡片和專案的任務清單中。 *Where:* Queue 的 Done 分頁。 *Since:* 2.517.0
- **彈出模型** — 解除安裝所有已載入的模型以釋放顯示卡。 *Where:* 選單列
- **無邊框應用視窗** — 工作室以帶自訂標題欄的獨立視窗開啟，而不是瀏覽器分頁；瀏覽器方式仍然可用。 *Where:* 桌面應用。 *Since:* 2.45.0
- **主控台** — ComfyUI、各工作程序和每個任務的即時日誌。 *Where:* Console 面板
- **ComfyUI 面板** — ComfyUI 自身的介面嵌入在工作室中，並帶有重新載入和在瀏覽器中開啟的按鈕。 *Where:* ComfyUI 面板。 *Since:* 2.120.0
- **處處有工具提示，專家模式** — 每個按鈕都有工具提示；熟悉操作後，Expert mode 會隱藏幫助段落。 *Where:* Settings > General
- **空格鍵隨處暫停** — 只要不是在輸入文字，Space 即可暫停畫布、即時預覽或 Preview 面板中的影片。 *Where:* 任意位置。 *Since:* 2.410.0
- **媒體檢視器** — 點選任意縮圖即可全視窗開啟：在清單中滑動切換、以指標為中心縮放、平移、播放影片和聲音、開啟原檔案。 *Where:* Gallery、Assets 和 References。 *Since:* 2.80.0
- **檢視器中的渲染詳情** — 預覽對話方塊顯示圖片或片段的種子、CFG、步數、取樣器、模型、LoRA、尺寸、渲染時間和提示詞。 *Where:* 預覽對話方塊
- **🔍 查詢任何內容（Ctrl+K）** — 命令面板，覆蓋所有面板、浮動視窗、選單 / 狀態列按鈕、Settings 欄位、工作區、Generate 模式、風格、指南章節和快捷鍵；按 Enter 即顯示 / 開啟 / 執行，指南會在 📖 Help 視窗中開啟。 *Where:* Ctrl+K 或選單列中的 🔍. *Since:* 2.530.0
- **頂部欄的應用條** — 🖼 影像編輯器（✉ 郵件、▦ 電子表格、🎞 幻燈片推出後加入）| 📐 SolidCraft 📏 Sketcher 作為圖示放在工作區和 🔍 之後，移出狀態列；開啟時點亮，點選開啟 / 關閉。*Where:* 頂部欄。*Since:* 2.817.0
- **🚓 Police Chase - 休息時玩的遊戲** — 獨立停駐窗中的 3D 迷宮追逐：在夜色城市裡駕駛逃逸車，收集每一袋現金，同時躲開四輛警車（每輛追法不同）；📡 干擾器能讓局勢反轉幾秒——撞上警車它就回警局。每一關都是新城市。鏡頭：整座城市或車後視角；方向鍵 / WASD、遊戲手把或滑動操作；音效即時合成（預設關閉）；最好的十個分數保存在這台電腦上。不打擾工作：隱藏、轉到背景或失去焦點時暫停，暫停時不繪製任何內容，渲染進行時以輕量模式執行（或暫停——由你選擇）。打開前保持隱藏。*Where:* 頂部欄的 🚓 按鈕。*Since:* 2.935.0
- **🚓 Police Chase 美術包** — 遊戲可以換上逼真的城市：美術包（由 scripts/chase_assets.py 從你自己的 Blender 城市和道路套件製作）帶來有車道線的瀝青路、人行道、鋪磚的警局廣場，以及從你的模型算繪的建築——每個街區一棟包中的建築，朝向隨機。沒有美術包時遊戲維持原樣。美術包不放進公開儲存庫，以單獨的 zip 提供。*Where:* Police Chase（ext/chasedock/assets）。*Since:* 2.936.0
- **🚓 Police Chase：3D 汽車、漢堡和蛋糕** — 有美術包時，逃逸車和警車是真正的 3D 模型（警車四種顏色，車頂有閃爍的警燈），由 scripts/chase_car.py 精簡到適合遊戲的大小；要收集的是漢堡，獎勵是蛋糕（有沒有美術包都一樣）。*Where:* Police Chase。*Since:* 2.937.0
- **🚓 Police Chase：火箭筒和警車絕招** — 角落的道具變成 🚀 火箭筒：生效期間警車逃跑，按 Space 發射火箭，可把兩個漢堡距離內的警車送回警局。每輛警車各有絕招：Sarge 放置 🚧 路障（火箭可炸開），Cutter 在直路上開 ⚡ 氮氣加速，Flanker 鋪設釘刺帶（壓上會減速），Rookie 帶 🛡 護盾可擋一發火箭。每輛車都有車頭燈，爆炸照亮街道；有美術包時建築帶磚牆、玻璃和亮著的窗戶。*Where:* Police Chase。*Since:* 2.938.0
- **🚓 Police Chase：場景、現代光照、三種視角** — 迷宮可以是城市、郊區（亮燈的房子、草坪、樹籬、路燈）、森林（松樹、岩石、螢火蟲、土路）或鄉村（農田、乾草捲、穀倉、筒倉、柵欄、碎石路）——🗺 Auto 每關換一個。電影感光照，月光或夕陽的柔和陰影，發光的車頭燈、警燈和路燈。按 V 切換視角：全景、跟隨車輛的無人機、駕駛視角。*Where:* Police Chase。*Since:* 2.939.0
- **🚓 Police Chase：爆炸、自動發射、閃避、⚡ 加速道具** — ⛶ 像影像編輯器的 🎨 全螢幕一樣全螢幕遊戲。🚀 發射器會自動向兩個車身距離內的警車開火，命中後警車爆炸（火焰、煙霧、飛散的碎片）；警車會在下一個路口嘗試閃避；被抓到時你的車會爆炸。⚡ 加速道具隨機出現在道路上，先到者加速。
- **🚓 Police Chase：音樂和音效** — bitGen 在遊戲中即時產生的原創街機追逐音樂（沒有音訊檔案）：警車越近節奏越快、越飽滿；🚀 發射器期間切換為加強版；暫停時音樂變小並發悶。引擎聲隨車速變化，急轉彎時輪胎尖叫，爆炸聲分層（低沉轟鳴、爆裂、劈啪的火焰、碎片），並從螢幕上發生的位置傳來。⚙ 可設定音樂和音效音量，以及是否開啟聲音開始遊戲。*位置：* Police Chase。*版本：* 2.943.0
- **🎓 Life Choices：一生的棋盤遊戲** — 你和 1-5 個機器人在環形 2D 棋盤上從高中走到退休。高中格子是高三以上難度的測驗、數學題和文字謎題（答對得錢和 IQ，答錯三次退學）；之後是大學（大學難度考試、學生貸款）、學徒（每回合一格）或工廠（直接進入投資環）；依 IQ 和資歷提供工作、升職、裁員、夜校；收入穩定後可買房產（房客和停在此格的玩家付租金）、股票，銀行最多貸款五倍年薪。30、45 或 65 歲退休，淨資產 + IQ + 資歷決定勝負。邊玩邊自動儲存。*位置：* 頂部欄的 🎓。*版本：* 2.944.0
- **🎓 Life Choices：土地與房屋環** — 投資環外的新環（經土地辦公室進入）：可蓋房的土地、狀況良好的房屋（全額租金）和需要翻新的房屋（便宜、租金少；花價值四分之一翻新後價值提高一半）。建商、市政稅和 85% 的拍賣；機器人也會購買、蓋房和翻新。舊存檔也會帶上這個環繼續。*位置：* 🎓 Life Choices。*版本：* 2.945.0
- **🎓 Life Choices：🎲 兩顆骰子的運氣** — 每回合擲兩顆骰子，點數總和就是你這段時間的運氣：從雙 1（最差）到普通的 6-8，再到雙 6（最好，再擲一次）。運氣隨人生階段而變：上學時弄丟公車卡或收到生日禮物，工作時罰款或退稅，在投資環上房產遭風暴、繼承遺產或中樂透。在投資環和土地與房屋環上依兩顆骰子的總和前進。顯示骰子、2-12 運氣表和你上一次的點數；機器人也擲骰子。*位置：* 🎓 Life Choices。*版本：* 2.946.0
- **🎓 Life Choices：帳單、保險和澳洲稅** — 開始工作後，每季帳單逐項列出：擁有住房前的房租、水電瓦斯、電話、交通、飲食（從自己煮到常外食）和娛樂（野餐比看電影便宜，度假最貴——娛樂讓你的 ❤ 幸福感保持，最後計入得分）。健康、汽車和房屋保險：付保費後，承保範圍內的厄運只需付自負額。薪資依 2026-27 年度澳洲居民稅率課稅，含低收入稅收抵減、2% 的 Medicare 稅以及無住院保險時的附加稅；每年生日報稅，扣除項（1,000 澳元標準扣除，或出租房產的貸款利息、地方稅和修繕費）帶來退稅或補稅。*位置：* 🎓 Life Choices ▸ 💸 預算、🛡 保險和稅。*版本：* 2.947.0
- **🎓 Life Choices：合租和室友運氣** — 租屋時可以自己住，或合租，房租和帳單約減半。合租時同一對骰子還決定室友運氣：室友欠租搬走、客廳被派對弄壞、爭吵——或一起煮飯、電影之夜、成為摯友的室友——影響你的現金和 ❤ 幸福感。*位置：* 🎓 Life Choices ▸ 💸 預算 ▸ 住房。*版本：* 2.948.0
- **🚓 Police Chase / 🎓 Life Choices：按 Esc 回到停駐窗，屋頂點亮** — 按 Esc、🗗 結束或視窗離開全螢幕（F11）時，兩個遊戲都會回到各自的停駐窗（追逐暫停）；追逐中每棟樓的屋頂都有淡淡發亮的邊緣，比道路稍暗一點（2.950.1），從上方能看清街區，又不搶車輛的視線。*位置：* 🚓 Police Chase、🎓 Life Choices。*版本：* 2.950.0
- **🎓 Life Choices：題目對話框、計算機、中央的骰子** — 題目在棋盤下方的框中開啟，旁邊有 🧮 計算機（➜ 把結果填入答案框；可拖動該框 - 2.952.0）；兩顆骰子落在棋盤中央的圓圈裡，顯示點數和運氣；輪到你時按 Enter 擲骰子（2.952.0）。*位置：* 🎓 Life Choices。*版本：* 2.951.0
- **🎓 Life Choices：輪流遊玩與 🧠 LLM 玩家** — 2 到 6 名玩家：在同一台電腦上輪流遊玩的真人、依規則行動的機器人和 🧠 LLM 玩家，可任意組合。每位真人的回合開始前會出現「把電腦交給……」畫面（按 ▶ 或 Enter 開始——誰也不能替別人擲骰子）。🧠 LLM 玩家的選擇（大學、技工或工廠、工作、買房、建房、銀行、交易所）由 bitGen 中載入的 LLM 決定——它會得知玩家的處境和可選項，理由記在日誌裡；在限定時間內（10 / 20 / 45 秒）沒有回答，就依機器人的規則行動。每位真人的分數都會進入 🏆。*位置：* 🎓 Life Choices ▸ ▶ 新遊戲。*版本：* 2.964.0
- **🔒 本機安全與你的名字** — 設定 ▸ 安全可以在 bitGen Studio 啟動時要求輸入使用者名稱和密碼。僅限本機：以加鹽雜湊儲存在這台電腦上，從不上傳，也不需要帳號。聊天的 LLM（以及 📱 App 的語音）會用你的偏好名字親切地稱呼你，Police Chase 的高分榜也會使用它。設定 ▸ 安全還可以儲存一個選填的電子郵件，💬 加入社群 會開啟社群面板，並用這裡的資訊填好加入表單（按下加入之前不會傳送任何內容）。設定 ▸ 一般可以隱藏啟動畫面，🚓 Police Chase 的 ⛶ 現在會佔滿整個螢幕。
- **Ctrl+P：將提示詞面板置於最前** — 在應用中任何地方，包括正在輸入框中打字時：提示詞面板會開啟、展開，從關閉的 ▣ 面板中移出，並顯示在浮動視窗或最大化面板之上，焦點置於提示詞框。 *Where:* 任何地方，🎨 Full Screen 中也可以（2.646.0）。 *Since:* 2.645.0
- **最後使用的浮動面板在最上面** — 💬 Community、Basic Settings、LLM tokens、▣ 面板、你自己命名的面板、浮動的主面板、舞台面板和語音聊天，在應用程式其餘部分之上共用一個順序：點擊或打開其中一個，它就會到最上面（命名面板不會再遮住 Community）。 *Where:* 每個浮動面板。 *Since:* 2.724.0
- **⏳ 忙碌動畫** — 載入、建置、匯入、轉換、下載或安裝時，視窗底部會出現一個旋轉的提示條，顯示正在做什麼並計秒（多個會疊放；完成時 ✓ / ✗）；很快完成的操作不會閃現。 *Where:* 整個應用。 *Since:* 3.27.1

### 面板與佈局

- **停靠或浮動時最大化** — 適用於 Sketcher、Timeline 和 Image editor：停靠時，⛶ 填滿所在列的高度，並把下方的面板向下推；浮動時，⛶ 佔滿整個視窗並關閉其他面板（還原時恢復）。Sketcher 在列中有自己可調整的高度。 *Where:* 面板的 ⛶。 *Since:* 2.658.0
- **摺疊與最大化** — 每個面板都可以摺疊到只剩標題欄，或者最大化；其他面板保持開啟並保留各自的高度，按 Esc 還原。 *Where:* 每個面板的標題欄
- **固定** — 固定按鈕會鎖定面板目前的高度（側邊面板則為寬度）；之後可以縮小，但不能變高。 *Where:* 每個面板標題欄中的第一個按鈕。 *Since:* 2.381.0
- **記住的佈局** — 每個面板的狀態、高度、寬度、固定和最大化都儲存在 docker_status.json 中，並在任何內容繪製之前載入。 *Where:* 安裝資料夾。 *Since:* 2.381.0
- **面板配置** — 為每組經常一起開啟的面板儲存一個佈局（尺寸、哪些面板在螢幕上、側邊面板和浮動面板），每組最多六種螢幕尺寸，自動載入。 *Where:* 選單列右側的 Docker layout 按鈕。 *Since:* 2.392.0
- **浮動提示詞面板** — 提示詞面板可以作為獨立視窗浮動；可拖曳、調整大小、摺疊，或停靠到其他面板的上方、下方或旁邊。 *Where:* 按鍵 P。 *Since:* 2.389.0
- **浮動的 Basic Settings 與 LLM tokens** — 兩者都是獨立面板：可以浮動，可以作為分頁停靠到其他面板中，可以放在某一列的旁邊或裡面，也可以放入左側面板的清單。 *Where:* 按鍵 S 和 L。 *Since:* 2.393.0
- **命名面板** — 建立一個使用自訂名稱的空浮動面板，再把浮動面板作為分頁停靠進去；它可以浮動在整個應用之上，也可以限定在某個面板之內。 *Where:* Docker layout > New docker。 *Since:* 2.438.0
- **▣ Docker：供其他面板放入的空面板** — 用狀態列的 ▣ Docker 或 Ctrl+Alt+D 顯示它，用 ⇱ 讓主面板浮動後拖進去；橙色線條顯示每個面板的落點（並排或堆疊），並有分隔條用於調整大小。 *Where:* 狀態列 > ▣ Docker。 *Since:* 2.545.0
- **拖入面板、設為常駐、刪除** — 拖曳主面板自身的標題欄即可將其拖入；📌 把 ▣ 面板變成主列中的常規面板，🗑 刪除它及其按鈕；狀態列按鈕顯示它的名稱。 *Where:* ▣ 面板的標題欄。 *Since:* 2.549.0
- **面板標題右鍵選單** — 右鍵點選你建立的面板（浮動或常駐），可選擇 Rename、其佈局、Make permanent / Float it again 以及 Delete docker。 *Where:* ▣ 面板的標題欄。 *Since:* 2.550.0
- **命名面板的佈局與標題** — 命名面板把其中的面板顯示為分頁、並排或堆疊（標題中的 ⇆ / ⇅，或 ⚙ > Layout）；雙擊標題即可就地重新命名。 *Where:* 命名面板的標題欄。 *Since:* 2.545.0
- **對話方塊置中顯示** — 對話方塊和訊息框在螢幕中央開啟，或在你上次移動到的位置開啟。 *Where:* dialog_layout.cfg。 *Since:* 2.438.0
- **面板佈局檔案** — 每個浮動面板的位置、尺寸、名稱和分頁都儲存在 panel_layout.cfg 中。 *Where:* 安裝資料夾。 *Since:* 2.438.0
- **StoryBoard 可以浮動** — StoryBoard 面板可以成為獨立視窗，作為分頁停靠到命名面板中，或回到時間軸下方。 *Where:* StoryBoard 標題欄。 *Since:* 2.456.0
- **在側邊面板旁最大化** — ⛶ 填滿已開啟的 Gallery / Queue / References / Assets / 左側面板之間的空間。 *Since:* 2.538.0
- **工作區** — 選單列中的 Workspace 下拉式清單：Basic、Image editing、Video editing、Music video、Expert。每個工作區顯示該類工作所需的面板，隱藏用不到的按鈕（不會停用任何功能），並記住你自己的改動；↺ 可重設某個工作區。 *Where:* 選單列. *Since:* 2.526.0
- **▁ ⛶ ✕ 面板標題欄** — 將浮動面板最小化為標題欄、最大化到整個視窗並可還原，或將其關閉。 *Where:* 每個浮動面板. *Since:* 2.532.0
- **把停靠窗停靠到另一個停靠窗的上方或下方** — 把浮動停靠窗拖到你的停靠窗（浮動的，或停靠在主列中的 ▣ 停靠窗）裡某個停靠窗的上邊緣或下邊緣附近，兩者就會在那裡上下堆疊；拖到堆疊上時會放到其中停靠窗之間；拖到側邊或中間則像以前一樣並排或作為標籤新增；浮動停靠窗總是顯示在停靠於停靠窗內的停靠窗前面。 *Where:* 你的任何停靠窗（⊞ Docker configs ▸ ▣ New docker…、▣ 停靠窗）。 *Since:* 2.764.5
- **摺疊面板** — 側邊面板可摺疊為細長的標題列；影像編輯器的面板組可摺疊為其分頁，並可用 ✕ 關閉；View ▸ Dockers 可顯示或隱藏每個面板。 *Where:* 面板標題欄中的 ▾；影像編輯器的 View 選單. *Since:* 2.514.0
- **面板欄可放入任意浮動面板** — 按住標題將浮動面板（用 ⇱ 浮動出來的主面板、▣ 面板、Basic Settings、LLM tokens、提示詞面板、⏳ Pending）拖到影像編輯器的面板欄上，即可停靠在此——可從其標題欄摺疊、移動、調整大小或再次浮動；下次啟動時保留，並隨編輯器一起顯示 / 隱藏。 *Where:* 影像編輯器的面板欄（Layers 所在處）。 *Since:* 2.609.0
- **▣ 面板可容納任意麵板** — 與其他浮動面板位於同一浮動層（而非置於所有內容之上），拖曳面板時會顯示輪廓；Settings、References、Assets、Queue、Gallery 和 StoryBoard 可按住標題欄拖入。 *Where:* 狀態列的 ▣ Docker（Ctrl+Alt+D）。 *Since:* 2.558.0
- **▣ 面板可停靠，任何面板都能放入** — 按住標題欄拖曳浮動的 ▣ 面板，可將其停靠到某個面板的上方 / 下方 / 旁邊，或停靠到側邊面板中（藍色放置區域）；Basic Settings、LLM tokens 和提示詞面板可放入 ▣ 面板，也可再浮動出來。 *Where:* 狀態列的 ▣ Docker（Ctrl+Alt+D）。 *Since:* 2.560.0
- **將 ▣ 面板作為獨立的一欄** — 放到兩欄之間的接縫處（或視窗邊緣）時，它會變成一個全高的欄，並帶有自己的分隔條；重新啟動後保留。 *Where:* 按住標題欄拖曳 ▣ 面板。 *Since:* 2.561.0
- **面板按離開時的佈局恢復** — ▣ 面板的成員、標籤順序、目前顯示的分頁、隱藏 / 摺疊狀態、最小化的浮動面板、擴充功能面板——重新啟動後都會保留。 *Since:* 2.575.0
- **設定 ▸ 面板** — 列出每個面板和浮動視窗（包括擴充功能的），顯示其所在位置，↺ Reset 可將其恢復到預設位置和大小；↺ Reset all 全部重設。 *Where:* Settings ▸ Dockers。 *Since:* 2.579.0
- **面板開關 + 佈局** — 👁 關閉某個面板及其狀態列按鈕；🗂 Layouts 可儲存 / 應用 / 匯出 / 匯入整個面板佈局及主題（layouts/<name>.json）；★ Save as the default = layouts/default.json + themes/default.json，用於全新安裝。 *Where:* Settings ▸ Dockers。 *Since:* 2.587.0
- **💾 面板佈局儲存每個面板** — ⊞ 面板佈局 ▸ 💾 儲存佈局 會顯示已儲存（✓ 已儲存），並儲存每個面板 - 主列中的、擴充功能的、浮動視窗和命名 ▣ 面板 - 的位置、大小和狀態（正常、最小化、最大化、隱藏）；載入會全部恢復。 *Where:* 選單列的 ⊞ 面板佈局。 *Since:* 2.891.0
- **🧯 視窗會自行恢復** — 桌面視窗崩潰或卡住時，會詢問 重新載入 / 重設面板和快取後重新啟動 / 退出；新版本或沒能啟動起來的一次啟動會清除快取，連續兩次還會重設面板 - 儲存在 backups\layout-auto-… 中，記錄在 logs\electron-crash.log；手動：設定 ▸ 面板 ▸ 🧯 重設面板和快取…；在瀏覽器中用 ?safe-layout=1。 *Where:* 桌面應用；設定 ▸ 面板。 *Since:* 2.891.0

### 主題與外觀

- **主題** — Dark、Darker（OLED 純黑）、Slate、Light 和 High contrast 會改變整個應用的外觀，影像編輯器也包括在內。 *Where:* Settings > Themes。 *Since:* 2.432.0
- **強調色** — 為按鈕、亮起的分頁和滑塊設定任意顏色。 *Where:* Settings > Themes。 *Since:* 2.432.0
- **介面大小** — 一個滑塊同時縮放所有字型和面板，範圍為 60 到 175 %。 *Where:* Settings > Themes。 *Since:* 2.432.0
- **自訂顏色** — 為主題的每個部分單獨設定顏色（背景、面板、線條、文字、正常、錯誤、懸停、畫布、選取）。 *Where:* Settings > Themes > Customize。 *Since:* 2.435.0
- **已儲存的主題** — 把主題儲存為 themes 資料夾中的 .json 檔案，從其卡片載入，匯出和匯入；匯入時會把你原來的主題保留為 <name>_old.json，立即儲存匯入的主題，↶ Revert 可以恢復原樣（2.709.0）。 *Where:* Settings > Themes。 *Since:* 2.435.0
- **主題編輯模式** — 點選螢幕上的任意元素即可選取它，並更改其字型、大小、顏色、陰影、圓角半徑或圖示，可作用於此元素、所有同類元素或其整個類別。 *Where:* 頂端列中的畫筆按鈕。 *Since:* 2.443.0
- **主題編輯模式下對話方塊照常可用** — 該模式開啟時，對話方塊和彈出選單照常響應點選和按鍵。 *Where:* 主題編輯模式。 *Since:* 2.455.0
- **編輯器主題** — 影像編輯器跟隨應用主題，或使用自己的 Pro、Studio 或 Classic 外觀。 *Where:* 影像編輯器的 Window > Theme。 *Since:* 2.393.0
- **bitGen Default 主題 + Ctrl+Alt+S** — Ctrl+Alt+S 可在任意位置開啟 Settings；Ctrl+Alt+Shift+T、⟲ bitGen Default 或 ?theme=default 會恢復內建預設主題（Dark，無元素樣式，介面大小 100 %），↶ The theme before 可復原此操作；內建主題不能被覆蓋或刪除。 *Where:* 任意位置；Settings ▸ Themes。 *Since:* 2.636.0
- **主題編輯模式：調整大小、移動、隱藏、重新命名** — 拖曳手柄調整元素大小，拖曳元素移動位置，隱藏元素或修改其文字；每次修改都會儲存在 themes/<name>.tmp 中，退出編輯模式時可選擇 Save theme、Save theme as…、Reset theme、Not now 或 Cancel。 *Where:* 頂部欄中的 🖌. *Since:* 2.514.0
- **主題編輯模式：每個按鈕及其文字** — 雙擊任意文字（按鈕、面板標題、分頁、標籤、標題、提示）即可就地修改；可重新命名下拉式清單的選項；可修改佔位文字和工具提示；浮動工具面板的編輯方式與面板相同；Shift+點選（2.682.0）或 Alt+點選可執行按鈕的操作，並在不退出該模式的情況下開啟分割槽 / 分頁 / 選單。 *Where:* 頂部欄中的 🖌. *Since:* 2.623.0
- **僅在 Expert 模式下隱藏** — 主題可以只在開啟 Expert 模式時隱藏某個元素；Basic 模式下仍會顯示。 *Where:* 主題編輯模式 > Style 面板 > Hide. *Since:* 2.544.0
- **對話方塊的主題編輯模式** — Ctrl+Shift+Alt+E 也可為開啟的對話方塊（Settings 等）設定樣式；Ctrl+S 儲存主題並退出。 *Where:* 任意位置. *Since:* 2.515.0
- **主題編輯器：對齊、內邊距、外邊距、圓角** — Style 面板可對齊文字（左 / 置中 / 右 / 兩端對齊，上 / 中 / 下——適用於按鈕、彈性行 / 列、網格和文字塊），為元素及其文字設定內邊距和外邊距（每一邊單獨設定，= 同時設定四邊），並可單獨設定每個角的圓角。 *Where:* 🖌 Edit theme 模式 ▸ 點選某個元素 ▸ Text / Box。 *Since:* 2.567.0
- **在主題編輯模式中重新命名面板標題和任意文字** — 面板的標題欄，以及按鈕 / 框旁帶文字的任意元素，都可改用新文字（保留下拉箭頭和按鈕，摺疊後依然保留新文字）。 *Where:* 🖌 主題編輯模式 ▸ 選取 ▸ Layout ▸ Text。 *Since:* 2.574.0
- **主題編輯 ▸ Apply to: This element only（預設）** — 每次選取都只作用於該元素本身；新文字絕不會擴散到其他面板或元素。 *Where:* 🖌 主題編輯模式 ▸ Apply to。 *Since:* 2.574.1
- **Neural blue 主題和 bitGen 大腦圖片** — 午夜海軍藍配電光藍強調色的主題；啟動畫面是大腦影片，左上角顯示標誌（自 2.752.0 起；此前隨機顯示片頭影片或大腦）；新安裝的第一個專案會在 Assets ▸ Images 中自帶這張圖片。 *Where:* Settings ▸ Themes、啟動畫面、Assets ▸ Images。 *Since:* 2.726.0

### 專案與儲存

- **專案** — 所有內容都存放在各自的專案資料夾中：輸出、影片、影像、聲音、角色和場景。 *Where:* 選單列的 New、Open 和 Save
- **儲存一切內容** — 歌曲和場景、提示詞、對話、角色、環境、參考圖、素材、相簿、時間軸以及每個面板的欄位。 *Where:* 選單列的 Save。 *Since:* 2.372.0
- **另存新檔** — 以新名稱複製整個專案並開啟副本；已存在的名稱會被拒絕。 *Where:* 選單列。 *Since:* 2.372.0
- **🛟 防當機自動儲存** — 每次時間軸編輯會在最後一次操作 1.5 秒後儲存到專案檔案，專案的其餘部分每 30 秒儲存一次，當機、斷電或強制結束最多遺失一兩秒；當機後以最新的副本為準（編輯尚未寫入磁碟時保留瀏覽器中的副本並立即儲存，並顯示提示）；專案和時間軸檔案以安全方式寫入（新副本取代舊檔，上一個正常版本保留為 .bak），儲存中途中斷時還原上一個正常的時間軸，而非空白的時間軸。 *Where:* 自動。 *Since:* 3.43.0
- **新建專案從零開始** — 先儲存你離開的專案，然後每個面板都清空重新開始。 *Where:* 選單列的 New。 *Since:* 2.371.0
- **回收站** — 刪除的檔案會進入專案的回收站；可以還原、永久刪除或清空回收站。 *Where:* 選單列。 *Since:* 2.374.0
- **重設專案** — 清空專案並以相同名稱重新建立，同時停止其渲染並清除其已完成的任務。 *Where:* 選單列。 *Since:* 2.374.0
- **整個專案檔案（.bgp）** — 整個專案儲存為一個 XML 檔案，可以自包含全部媒體，也可以是一個小清單；採用流式讀寫，因此數 GB 也沒問題；開啟它會建立一個新專案。 *Where:* 選單列中的打包按鈕。 *Since:* 2.436.0
- **電影包** — 在 StoryBoard 上新建、儲存和載入整部電影（演員陣容、章節、場景和渲染）。 *Where:* StoryBoard 的選單列。 *Since:* 2.151.0
- **專案重設鎖定螢幕** — 專案重設期間，整個視窗會被遮罩覆蓋，顯示 "Resetting Project..."，帶有旋轉圓環、跳動的圓點、目前正在進行的操作和已用秒數；遮罩後面的任何內容都無法點選，並且會一直保持到重新載入完成、空專案開啟為止（"✓ Project reset"）。 *Where:* ↺ Reset project. *Since:* 2.599.0

### 素材、參考圖、相簿與佇列

- **素材面板** — 專案中的影像、影片和聲音；把檔案拖放到上面即可匯入。 *Where:* Assets 面板
- **素材分組** — （2.635.0：一個分組就是 Assets 資料夾中的一個資料夾）把檔案歸入分組；Send 把檔案移入該資料夾，Add 則同時在那裡建立連結。 *Where:* Assets 面板
- **全域素材與專案素材** — Assets 面板中的 📁 Project | 🌐 Global | All；專案素材位於 projects/<name>/Assets，全域素材（所有專案可用）位於 projects/Assets；上傳的檔案進入 Assets；右鍵點選可選擇 🌐 Move to Global / 📁 Move to Project。 *Where:* Assets 面板。 *Since:* 2.635.0
- **選擇並刪除素材** — 勾選、Ctrl+點選或 Shift+點選圖塊；刪除會把它們移入回收站，絕不會直接永久刪除。 *Where:* Assets 面板
- **🔎 用 AI 搜尋所有媒體** — 依畫面內容找鏡頭（「夜裡的紅色汽車」）：在素材（專案與全域）和圖庫中的所有圖片、影片和聲音裡，依視覺模型寫下的描述、標籤、產生時用的提示詞以及其中說的話來搜尋；一個詞也能找到它的複數和同義詞（red 找到 crimson，car 找到 sedan），包含全部詞的檔案排在前面。✨ 建立索引會讓視覺模型把還沒有描述的檔案各看一次（首次使用時下載 - 可選擇大小）；也支援 ★3、#標籤、type:video、in:gallery、is:pick、days:7、"兩個詞"、-詞。*位置:* 素材停駐欄頂部的 🔎 搜尋框。*版本:* 3.35.0
- **★ 評分、⚑ 標記和 🏷 標籤** — 為任何檔案打 1 到 5 星、⚑ 選用或 ✕ 棄用，並加上自己的標籤（可一次多個），與視覺模型給的標籤並列；指標在素材停駐欄上時按 1 … 5 / 0 可為所選檔案或指標下的檔案評分。*位置:* 素材圖塊或搜尋結果上的 ☆ 徽章，右鍵 ▸ ★ 評分、標記、標籤…。*版本:* 3.35.0
- **智慧分類** — 會自動更新的已儲存搜尋（★4 星以上、⚑ 選用、🆕 本週、✨ 尚未描述，以及你自己的）：之後被評分、加標籤或描述的檔案會自動加入。*位置:* 素材停駐欄 🔎 搜尋框下方的標籤；＋ 儲存為智慧分類。*版本:* 3.35.0
- **新增圖塊** — 虛線框的新增圖塊會開啟檔案對話方塊，用於新增圖片、影片或聲音，一次可新增多個。 *Where:* References 和 Assets。 *Since:* 2.394.0
- **參考圖面板** — 隨下一次生成一起傳送的圖片、影片和聲音；可從 Assets 或 Gallery 拖入。 *Where:* References 面板
- **相簿** — 所有渲染結果，分為影像、影片和音訊分頁；可以從這裡拖到參考圖、時間軸或場景上。 *Where:* Gallery
- **佇列** — 顯示卡上一次只執行一個任務；可以暫停、重新排序、中止和重試，每個任務都有自己的日誌。 *Where:* Queue。 *Since:* 2.122.0
- **Pending 與 Done 分頁** — 排隊中、執行中和被中斷的任務與已完成的任務分開顯示，並隨專案儲存；被中斷的任務可以繼續。 *Where:* Queue。 *Since:* 2.113.0
- **單張執行卡片** — 正在執行的渲染顯示為一張卡片，包含其提示詞、模式、尺寸、進度列以及分塊 / 步數 / 時間。 *Where:* Queue。 *Since:* 2.400.0
- **佇列中的每個工作保留自己的設定** — 工作依加入佇列時的設定算圖；佇列執行中變更的設定只套用於之後加入的工作（API 金鑰永遠是最新；工作記錄列出變更了什麼）。*Where:* Queue。 *Since:* 3.15.0
- **清除已完成的任務** — 從清單中移除所有已完成、失敗和已取消的任務，但不刪除檔案。 *Where:* Queue 標題欄
- **中止對話方塊** — 停止目前渲染、將其放到佇列最前面重試，或停止全部任務。 *Where:* Abort 按鈕
- **可重用的種子** — 每個已完成任務的詳細資訊，帶有一個按鈕，可把它的種子填回 Basic Settings。 *Where:* Queue 的資訊按鈕。 *Since:* 2.384.0
- **即時 ComfyUI 進度** — 每個影片任務都會顯示正在執行哪個節點以及 "step n of total"。 *Where:* Queue、場景卡片和 Generate 按鈕
- **佇列預設** — Normal / Quiet（夜間）/ Eco / Cool-down / Max performance / Custom：設定 GPU 功耗上限、任務之間的休息時間、顯示卡過熱時等待，以及降頻警告。 *Where:* 選單列的 ⏱. *Since:* 2.518.0
- **新渲染加入已開啟的預覽** — 預覽開啟期間完成的圖片會加入其縮圖條；✨ N new 可跳轉到新圖片。 *Where:* 圖片 / 影片預覽. *Since:* 2.534.0
- **Queue 的 Pending 標籤只顯示尚未完成的** — 排隊中和執行中的生成在 Pending;已完成、失敗和取消的在 Done(可用 ↻ 重新生成);Pending 的數量包括排隊中的。 *Where:* Queue。 *Since:* 2.784.1
- **資料夾篩選會記住所選資料夾；Basic Settings 儲存在 basic.cfg 中** — 每個資料夾篩選下拉框都會保留你選擇的資料夾（folder_filters.cfg）；Basic Settings 在更改時儲存到 basic.cfg，並在啟動時讀回。 *Where:* 任意模型下拉框的資料夾篩選、📁 瀏覽器、Model manager；Basic Settings。 *Since:* 2.559.0
- **恢復的任務回到所屬場景；不再自動播放** — 因重新啟動而中斷的 StoryBoard 場景，在 Queue 面板的 Pending 分頁中按下 ▶ Resume 後會取回其任務（執行狀態及其進度列）；影片和歌曲載入後處於暫停狀態，按 ▶ / Space 才開始播放。 *Where:* Queue 面板的 Pending 分頁；StoryBoard；播放器。 *Since:* 2.562.0
- **多選並拖曳多個片段；⛓ 順序排列** — 在 Gallery、Assets 或 References 中按住 Ctrl / Shift 點選多個片段，一起拖到時間軸上（最早的放在最上層，依次首尾相接）；⛓ Sequential 讓時間軸上的片段沿各圖層依次連續播放，刪除、新建圖層和修剪後都不會留下空隙。 *Where:* Gallery / Assets / References（Ctrl / Shift+點選、拖曳）；時間軸工具列 ▸ ⛓ Sequential。 *Since:* 2.571.0
- **隨處顯示目前步數 / 總步數** — 圖片（ComfyUI 和 sd-cli）、音樂和影片會即時報告取樣器步數，所有顯示正在執行的生成任務的面板、對話方塊和卡片都會顯示“第 n 步 / 共 total 步”。 *Since:* 2.574.0
- **✎→ 從任意檔案傳送到提示詞** — 將檔案的提示詞及其種子、cfg 和步數傳送到提示詞框 + Basic Settings。 *Where:* 相簿、Assets、References 的縮圖塊；檢視器的 ⓘ 詳情。 *Since:* 2.575.0
- **🧩 傳送到模型… / Ctrl+↓ 設為縮圖** — 檢視器可將圖片 / 影片 / 歌曲連同其後設資料傳送到某個模型的檔案中；Ctrl+↓ 將圖片設為該模型的縮圖。 *Where:* 檢視器；🧩 Model manager ▸ ⓘ。 *Since:* 2.576.0
- **🔁 圖樣（重複形狀）** — 把形狀沿路徑重複（直立，或隨路徑旋轉）、排成網格（欄 × 列、間距）或繞圓排列（半徑、起點、範圍）；數量、路徑上的起訖、逐一旋轉、大小（首 → 尾）；先選形狀再選路徑（鋼筆路徑、已存路徑、形狀圖層）；保留設定的圖樣圖層。 *Where:* 右鍵點圖層 / 畫面 / 路徑面板中的路徑；Layer ▸ 🔁 Pattern。 *Since:* 3.20.0
- **↝ 沿路徑** — 在文字上按右鍵 ▸ ↝ Add Text to Path（或圖層 ▸ ↝ Add Layer to Path），再按一下路徑：文字沿路徑排列，圖層變成沿路徑的圖樣；內容 ▸ ↝ On the path 中有圖樣屬性（數量、起迄、尺寸首 → 尾）；用移動工具沿路徑拖曳，放開處即為新的起點。 *Where:* 圖層右鍵選單、Layer。 *Since:* 3.25.0
- **路徑文字效果** — 設定文字如何排在路徑上：彩虹、傾斜（波浪 3D 緞帶效果 — 字母直立，路徑豎起處變細，往回走處鏡像）、3D 緞帶、階梯、重力；對齊：基線、上緣、下緣、置中。 *Where:* 路徑文字工具的選項列；⌒ Shape / 3D。 *Since:* 3.19.0
- **路徑另一側的副文字** — 在文字路徑（圓或曲線）的另一側再放一行文字：可單獨設定字型、樣式、大小和顏色、起始位置，可反向排列（徽章底部那一行）或同向懸掛，並可設定與路徑的間距。3.75.0：對齊＝主文字的起點／中點／終點（跟隨主文字）或絕對位置（滑桿）；獨立的角度／扭轉。*Where:* Properties ▸ Subtext（選取路徑上的文字）。*Since:* 3.67.0
- **文字的 3D 路徑** — 把文字路徑提升到 3D：在空間中傾斜的平面（斜看的文字環，文字平躺或豎立）、繞圓柱、繞球體或螺旋；旋轉、傾斜、鏡頭（透視），越遠的字越小，背面可鏡像顯示、淡化或隱藏，遠側淡化；副文字也隨之變化；3.73.0：🧊 環繞檢視路徑（右鍵）— 單一 3D 視圖，點擊視圖立方體即切換視角（前／後／左／右／上／下），在所看的平面內移動點（Alt＝深度），顯示／隱藏其他圖層，📷 使用此視圖。3.75.0：沿用鋼筆路徑自身的節點；在環繞檢視中雙擊路徑即可新增節點；主文字與副文字各有角度與扭轉滑桿。3.76.0：3D 路徑成為路徑屬性（↝ 在路徑上），也適用於放在路徑上的圖層、形狀和圖片（圖樣副本進入 3D，環繞檢視中設定節點深度）。*Where:* Properties > 🧊 3D path（選取路徑上的文字）。*Since:* 3.70.0
- **🖼 參考排序 + 企業資料庫中的卡紙** — 在參考停靠欄中把圖片、影片或聲音拖到同類的另一項上即可調整順序（圖片 6 拖到圖片 1 上 = 圖片 1，其餘依次移動；提示詞中的 <Picture n> / <Video n> / <Audio n> 標籤隨之更新；隨專案儲存）；企業資訊儲存在資料庫中時，📇 卡紙也儲存到那裡（在電腦之間共享，每個名稱一種，資料庫無響應時等待）。*Where:* 參考停靠欄；📇 名片拼版。*Since:* 2.898.0
- **預覽中的歌曲：視覺化效果，Next 播放下一首** — 在預覽中對歌曲或聲音按 ▶，會開始一個隨機選擇的視覺化效果（條形、鏡像、波形、圓環、星空、漣漪；🎲 換一個）；Next / Prev 跳到所點擊面板中的下一首 / 上一首並播放。 *Where:* 預覽（在 Gallery、Assets 或 References 中點擊歌曲）。 *Since:* 2.725.0
- **在預覽中逐格檢視影片 + 📷 擷取目前影格** — ⏴ 後退一格，⏵ 前進一格（按鍵 , 和 .），中間顯示影格編號，依影片真實影格率準確停在每一格；📷 Capture frame 把螢幕上的這一格從檔案本身擷取為影片原始尺寸的 PNG 儲存（素材 + 圖庫，<影片>_frame<n>.png），Shift+點擊同時放入參考。（2.908.0：圖庫切換到圖片分頁並醒目標示該影格的縮圖） *Where:* 顯示影片時預覽對話方塊的工具列。 *Since:* 2.903.0

### 檔案對話方塊與另存新檔

- **bitGen 自己的檔案對話方塊** — 快速存取、應用和專案資料夾、每個驅動器及其可用空間、位址列、支援萬用字元的搜尋、詳細資訊或大圖示檢視、新建資料夾和重新命名；在 Windows、macOS 和 Linux 上完全一致。 *Where:* 每個資料夾按鈕和 Choose file
- **從相簿另存新檔** — 每個相簿圖塊都有一個另存新檔圖示，會以 Save As 模式開啟檔案對話方塊。 *Where:* Gallery 圖塊
- **快速儲存** — 預覽對話方塊中的 Save 會把檔案複製到上次另存新檔的資料夾，不彈出對話方塊，也絕不覆蓋現有檔案。 *Where:* 預覽對話方塊

### 截圖螢幕錄影與遠端使用

- **截圖** — 把應用視窗或整個螢幕儲存到相簿。 *Where:* 選單列（Alt+Shift+S）
- **螢幕錄製** — 把應用或螢幕錄製為 H.264 mp4，可錄入電腦聲音和麥克風，並帶倒計時。 *Where:* 選單列（Alt+Shift+R）
- **在手機上使用** — 二維碼遠端連結：手機可以拍照和錄影、傳送音訊並與模型對話；所有內容都會進入專案。 *Where:* Settings > General。 *Since:* 2.132.0
- **📱 bitGen 應用程式（Android）：用手機使用你的電腦** — 用遠端存取的 QR 碼（拍一張照片）或連結配對一次；之後選擇影片或圖片風格、寫提示詞、從相機或手機加入圖片、設定尺寸、秒數和 Override style、查看 ⏱ 耗時估計並按 Generate——由你的電腦算圖（所有影片模型：MiniMax H3、Wan、LTX 2.3 / 2.5、H3 Long Video、PAN 2，以及圖片風格），佇列追蹤進度，相簿播放結果，並可在手機上 ⬇ 儲存 / ⤴ 分享。遠端存取現在對來自網路的每個請求都要求已配對裝置的金鑰（以前只保護手機頁面自己的端點），配對在重新啟動後仍然保留，QR 碼任何掃描器都能讀取（其格式資訊曾被轉置放置）。*Where:* 應用程式（mobile/ - 用 Android Studio 建置）；電腦上 Settings ▸ General ▸ Remote access。*Since:* 2.909.0
- **📱 bitGen 應用程式：🎵 音樂 + Galaxy Z Fold 版面** — Create 中的 🎵 Music：選擇電腦上的歌曲風格，填寫歌詞、聲音描述和長度（從風格自動填入）、標題以及 mp3 / flac / wav，由電腦製作歌曲；⏱ 顯示耗時，相簿的 Music 分頁播放，⬇ / ⤴ 儲存和分享。應用程式會依螢幕排版：精簡（外螢幕、分割畫面、彈出視窗——單欄，底部分頁）或寬螢幕（展開的螢幕、平板——左側 Create，右側佇列 / 相簿 / 設定，各在摺痕的一側），摺疊、展開或調整大小時即時切換並保留已輸入的內容；Flex 模式下播放的影片在上半螢幕、按鈕在下半螢幕；⛶ 隱藏手機的狀態列和導覽列。*Where:* 應用程式；工作室的提示詞停靠視窗在 🎶 Music 下也顯示 ⏱。*Since:* 2.910.0
- **📱 bitGen 應用程式：✨ LLM 寫歌 + 在 bitGen 中建置和安裝** — ✨ Write the song：在應用程式中輸入一個想法（「一首關於曼谷霓虹雨的歌」），電腦上的 LLM 會寫出標題、聲音和歌詞——與工作室提示詞聊天（「做一首關於……的歌」）相同的寫歌器，並依照音樂風格本身的聲音來寫。Settings ▸ General ▸ Remote ▸ 📱 The bitGen app 在本電腦上建置應用程式（已安裝 Android Studio 時使用其 Java 21 和 Android SDK，否則 ⬇ Get the build tools 下載約 1.5–2 GB），並透過無線偵錯經 Wi-Fi 安裝到手機上——用手機的 6 位數配對碼配對一次，之後 🔨 Build + install 會把每個新版本裝到手機上並啟動，無需點按（透過 mDNS 再次找到手機）；⬇ APK file 可手動複製。*Where:* 應用程式的 🎵 Music；Settings ▸ General ▸ Remote。*Since:* 2.911.0
- **📱 無需無線偵錯安裝 bitGen 應用程式：📲 掃碼安裝、⬆ 更新、📂 Phone Link** — 📲 Install with a QR：用手機相機掃描電腦上的 QR 碼，手機瀏覽器透過 Wi-Fi 從電腦下載應用程式，點選安裝即可（連結 15 分鐘內有效，只能開啟這一個檔案）。⬆ 更新：應用程式裝到手機後，會自動發現電腦上有更新的建置並提供 ⬆ Update - 下載後由 Android 安裝程式開啟（每次建置都有自己的 ID 和遞增的版本號，因此 Android 會覆蓋安裝舊版本）。📂 Show the APK 開啟資料夾並選取 APK，可拖入 Windows Phone Link 或透過 分享 ▸ Phone Link 傳送。從 Galaxy Store 以外安裝時，必須關閉三星的 Auto Blocker。*Where:* Settings ▸ General ▸ Remote ▸ 📱 The bitGen app；應用程式的 ⚙ Settings。*Since:* 2.912.0
- **📱 bitGen 應用程式：📶 無需 QR 碼在 Wi-Fi 上連線 + ☁ 透過中繼離家 6 小時** — 📶 Find my PC on Wi-Fi：應用程式會自己在手機的 Wi-Fi 上尋找 bitGen Studio（未配對開啟時，或按按鈕時）並請求連線 - 工作室中會出現一條提示，說明哪支手機想要連線，✔ Allow / ✕ Deny；或者先按 📱 Connect the phone（5 分鐘），下一個應用程式無需詢問即可連線。每次啟動時應用程式都會重新找到電腦，即使位址變了。離家時（行動數據、其他 Wi-Fi），在最後一次連上家中 Wi-Fi 後的 6 小時內，應用程式透過 tigerart.com.au 上的 bitGen 中繼繼續運作：每個請求和回應都用只有應用程式和電腦才有的金鑰封存（AES-256-GCM）- 中繼無法讀取；圖片和影片分段傳送。☁ Away from the Wi-Fi 可以關閉。*Where:* Settings ▸ General ▸ Remote ▸ 📶 The bitGen app on this Wi-Fi；應用程式的連線畫面。*Since:* 2.913.0
- **📱 bitGen 應用程式：🎙 Talk + Remote access ▾（Wi-Fi、中繼或 Cloudflare）** — 🎙 Talk：點一下說話，電腦用自己的語音辨識聽寫，由說的話決定做什麼：「find …」「find out about …」「search for …」搜尋網路並附上來源回答；「make a video of …」「make a picture of …」「make a song about …」填好創作畫面並按 Generate（歌曲先寫詞）；「fix this photo」「colourise this photo」用編輯風格修復你加入的照片；也可以用自己的短語（「show me = picture」）；其他內容則與電腦的 LLM 聊天，可以朗讀回答。🎙 Speak the prompt 把你說的話寫進提示詞。Settings ▸ General ▸ Remote access 改為下拉選單：Off、僅此 Wi-Fi、Wi-Fi + 離家時透過中繼（tigerart.com.au 上的 bitGen 中繼只允許其管理員；任何人都可以把 relay.php 和金鑰放在自己的主機上），或 Wi-Fi + 離家時透過 bitGen 自行下載並執行的 Cloudflare 快速通道 - 無需帳號、無需輸入、無需 DDNS。*Where:* 應用程式的 🎙 Talk 分頁和 Create；Settings ▸ General ▸ Remote access。*Since:* 2.914.0
- **📱 bitGen 應用程式：會說話的助理 + 滑動圖庫** — 🎙 Talk 現在是對話：它能聽出你什麼時候說完，電腦回答，手機用自己的語音說出答案，然後繼續聆聽；生成內容、說 bye / that's all 或按 ✕ End 即結束。按 Generate 後，生成的圖片、影片或歌曲會自動開啟。檢視器是滑動圖庫：左右滑動看下一個 / 上一個，上下滑動返回 Create；歌曲播放時有隨機的動態視覺化。在 bitGen Studio 中，「想要連線」提示條會顯示在開啟的設定視窗之上，按 ✔ Allow 或 ✕ Deny 後立即消失。*Where:* 應用程式的 🎙 Talk、圖庫和檢視器；bitGen Studio。*Since:* 2.915.0
- **📱 bitGen 應用程式：參考素材 - 來自手機或電腦的圖片、影片和聲音** — 在 Create 中，＋ 🖼 Picture、＋ 🎬 Video 和 ＋ 🎵 Audio 都可以來自相機（或 🎙 錄音）、手機圖庫 / 檔案，或 💻 你的電腦（專案素材和圖庫）。影片渲染最多可用 9 張圖片、3 段影片和 3 段聲音作為參考（MiniMax H3 的參考影片和聲音，LTX 也可以）；圖片風格使用圖片。*Where:* 應用程式的 Create 畫面。*Since:* 2.916.0
- **影像編輯器關閉時用參考圖編輯 / 合成** — 影像編輯器以任何方式關閉（✕、最小化、版面中 👁 關閉、所在的停駐群組或視窗被隱藏、在另一個分頁後面），或已開啟但沒有圖片時，提示詞停駐窗的 ✏ Edit 與 🧩 Compose 使用 References 停駐窗的圖片：一張即編輯，兩到三張即合成；標籤顯示 🖼 N reference(s)。*Where:* 提示詞停駐窗的 ▾ 下拉選單（🖼 Image）。*Since:* 2.917.0
- **🗣 LongCat Avatar 1.6 - 跟著聲音說話或唱歌的人物** — 基於美團 LongCat 的 LongCat-Video-Avatar 1.6 的影片風格：References 停駐窗的第一個聲音是說話聲（清晰的人聲，或用 Stems 停駐窗分離出的歌曲人聲），第一張圖片是人物（沒有圖片 = 只根據提示詞生成人物）；影片與聲音一樣長 - 25 fps，480p（Basic Settings 的尺寸為 720 或以上時為 720p，採用與圖片比例最接近的官方尺寸），每段 3.7 秒用 8 步蒸餾取樣，每段接著上一段生成，超過 10 分鐘也能保持穩定；嘴型跟隨說話聲，說話聲在影片中。透過 PedroMarinhoDev 的 ComfyUI-LongCat-Avatar 節點包在 ComfyUI 中執行；Settings ▸ Add-ons ▸ LongCat Avatar 1.6 會安裝節點包、int8 模型（12-16 GB 顯示卡可用 W4A8，或 bf16）、DMD + OPSD LoRA、Whisper large-v3 以及 Wan 2.1 的文字編碼器和 VAE（已有則略過）；📱 應用程式也能算圖。*Where:* 提示詞停駐窗中的 LongCat Avatar 1.6 影片風格；Settings ▸ Add-ons ▸ LongCat Avatar 1.6。*Since:* 2.918.0
- **🎙 與 bitGen 真正的對話（SAVA + Voice Isolator）** — 📱 應用程式的 🎙 Talk 和工作室的 🎙 語音聊天會在你說話時把聲音即時傳到電腦：Inworld 的 SAVA 能聽出你何時說完一句話（停下來思考不會被打斷，簡短的「是」會立即得到回答），Voice Isolator 會在 Whisper 辨識之前去除房間裡的噪音（電視、風扇、汽車）；應用程式的每一輪由電腦一次聽完並回答。Settings ▸ Add-ons ▸ Voice conversation 會安裝這兩者（Apache-2.0，獨立 venv，SAVA 用 CPU 就夠）；沒有安裝時——或經由中繼時——照舊按音量判斷。*Where:* 應用程式的 Talk 分頁；工作室的 🎙 語音聊天（Ctrl+Alt+V）；Settings ▸ Add-ons ▸ Voice conversation。*Since:* 2.919.0
- **✂ 影像編輯器中的 SAM 3** — Meta 的 Segment Anything 3 現在是預設的選取模型：點擊選取其下的物體，拖曳選取框內的物體，並新增以文字（"dog"、"女人的頭髮"、"red ball, yellow sun"）直接選取所有符合項目，不需第二個模型猜測；選取 ▸ 主體… 可把每個符合項目放到獨立圖層。⤓ 安裝只需下載一次（約 3.4 GB，獨立 venv，Hugging Face 權杖或無門檻鏡像）；「全部」（圖層 ▸ 分割圖層）仍使用小型 SAM ViT-B，安裝時一併加入。*Where:* 物件選取工具（W）及其尋找框；選取 ▸ 主體…；選取 ▸ Segment Anything 設定。*Since:* 2.920.0
- **🎙 在 📱 應用程式中用語音提問、聊天和搜尋** — 應用程式的 🎙 Talk 能聽懂你的意思："what is / what's / who / when / how much … / tell me about …" 是向電腦上 LLM 的提問，"find / search / look up …" 搜尋網路，"let's have a chat" 讓它成為 🤝 陪你聊天的朋友，"be my assistant" 變回 🧑‍💼 個人助理（也可用兩個按鈕）；🌐 Web 開啟後，問題和聊天在需要時會搜尋網際網路（關閉 = 僅用 LLM 自身知識）；每個回答都會朗讀出來並繼續聆聽。*Where:* bitGen 應用程式 ▸ 🎙 Talk（應用程式 1.9.0）。*Since:* 2.921.0
- **🎵 把歌曲檔案的標題、歌詞和詳細資料載入 Song 分頁** — bitGen 產生的每首歌現在都在自身標籤中帶有標題、歌詞和詳細資料（音樂播放器會顯示標題和歌詞；flac、mp3 和 wav），在音訊停駐視窗的 🎶 Song 分頁按 🎵 From file，或把歌曲從本機、圖庫或聲音素材拖到該分頁，即可從中填回標題、歌詞、描述、風格、長度、種子和儲存格式；以前的 bitGen 歌曲從其中的 ComfyUI 圖和檔名讀取，其他歌曲從播放器標籤讀取。*Where:* 音訊停駐視窗 ▸ 🎶 Song ▸ 🎵 From file，或拖放到 Song 分頁。*Since:* 2.922.0
- **🎤 把歌曲的歌詞轉寫到 Song 分頁** — 載入音訊停駐視窗 🎶 Song 分頁的歌曲（🎵 From file 或拖放）若標籤中沒有歌詞，會自動轉寫：歌曲分離（已安裝時）先把人聲從音樂中取出，語音轉文字聽出歌詞，放入歌詞框（每段一行，歌手停頓處空一行）；標題下的進度條顯示正在做什麼（取出人聲、載入語音模型、聽取歌詞）以及進度；🎤 Transcribe 可再次轉寫；歌詞框中已有的文字不會被自動覆蓋（⤵ Use the heard words 可放入）；未安裝語音轉文字時先跳出 ⬇ 下載 / 取消 對話框。*Where:* 音訊停駐視窗 ▸ 🎶 Song ▸ 🎤 Transcribe。*Since:* 2.923.0
- **🎨 📱 應用程式使用你的主題顏色** — 從 bitGen Studio 建置的 bitGen 應用程式（設定 ▸ 一般 ▸ 📱 The bitGen App ▸ 🔨 Build / Build + install）採用目前使用的工作室主題（Dark、Darker、Slate、Neural blue、Light、High contrast 或已儲存的主題，包括你的強調色和自訂顏色）：背景、面板、文字和強調色，GENERATE 的文字取在強調色上更易讀的黑或白，淺色主題下手機狀態列和導覽列圖示為深色；建置記錄會寫出主題名稱。在 bitGen 之外建置則保持應用程式原本的外觀。*Where:* 設定 ▸ 主題，然後 設定 ▸ 一般 ▸ 📱 The bitGen App ▸ 🔨 Build（應用程式 1.10.0）。*Since:* 2.924.0
- **⟳ 自動從 GitHub 更新 - 並重新建置 📱 應用程式** — 勾選「Update bitGen Studio from GitHub by itself」（每 1 / 3 / 6 / 12 小時 / 每天），bitGen Studio 會查看 GitHub，並像 ⤓ Update now 一樣更新自己（你的專案、設定、風格和模型不受影響）；當更新改變了 bitGen 應用程式時，會以你上一次 🔨 Build 的顏色自動重新建置應用程式，手機的 ⬆ Update 橫幅隨後會找到它（應用程式開啟時每 30 分鐘檢查一次，回到應用程式時也會檢查）。在算圖、歌曲、圖片、更新或應用程式建置執行時不會進行。需要重新啟動時，桌面應用程式會在 60 秒倒數後自動重新啟動（⟳ Restart now / Later = 一小時）；在瀏覽器中會提示你重新啟動 start.bat。⟳ Look now 立即檢查。需要先手動 🔨 Build 一次，且電腦保持開機；Android 仍需點擊安裝。*Where:* 設定 ▸ 一般 ▸ ⟳ Updates（應用程式 1.11.0）。*Since:* 2.925.0
- **🛡 安全：只有 bitGen Studio 自己的頁面才算「這台電腦」** — 整個工作室的威脅模型（docs/bitgen-studio-threat-model.md，採用 OpenAI 的 security-threat-model 方法）及其修正：電腦瀏覽器中開啟的其他網頁無法再存取 bitGen 的設定（拒絕 DNS 重新綁定、跨站提交和連結——頁面的位址和來源必須是這台電腦）；你編輯的網站在 👁 Preview 中以自己的來源執行指令碼，絕不以工作室身分執行（商店購物車在其中仍可使用）；已配對的手機不能再變更會執行程式的設定（ComfyUI / Python 路徑、LLM 的資料夾及其命令核准、技能、擴充功能、安裝、更新、應用程式建置）；桌面應用程式只把網頁和郵件連結交給 Windows（絕不交出 file:、search-ms: 或其他程式的協定），也不會在其視窗中顯示其他網站。*Where:* 全域（無需設定）。*Since:* 2.926.0
- **👂「Hi Gemma」- 📱 應用程式聽到名字就喚醒** — 在 設定 ▸ 一般 ▸ 🗣 The assistant 給助理取個名字（預設 Gemma），bitGen 應用程式開啟時只需說「Hi Gemma」（hey / hello / okay … 或只說名字）：應用程式開啟 Talk，回答（「Yes?」），對話像 🎙 Talk 一樣繼續——說「Hi Gemma, what's the time in Sydney?」問題會立即得到回答。手機聽到的每段短語音都傳送到電腦上常駐的 Whisper（已告知名字，依你的拼寫辨識；透過 Wi-Fi 或 Cloudflare 通道，從不經過中繼；不保存任何內容）；房間裡較長的說話（電視）會被忽略。LLM 也以這個名字回應。應用程式頂部列的 👂 表示正在聆聽——點按停止 / 開始；在背景或說話時不會聆聽。*Where:* 設定 ▸ 一般 ▸ 🗣 The assistant；應用程式的 👂（應用程式 1.12.0）。*Since:* 2.927.0
- **音訊視覺化** — 任何正在播放的聲音都會在預覽中顯示即時視覺化效果（頻譜、波形、圓環、粒子、語譜圖）。 *Where:* Preview。 *Since:* 2.106.0
- **360 度播放器** — 以環視檢視觀看任意等距柱狀投影影片：拖曳環顧，滾輪縮放。 *Where:* 播放器的 360 按鈕。 *Since:* 2.119.0

### 設定、模型與安裝

- **安裝程式** — 每個系統一個安裝程式，可安裝 Node.js、Python、ComfyUI、節點包和模型，並針對你的顯示卡進行調優。 *Where:* 安裝檔案。 *Since:* 2.331.0
- **公開測試版倉庫** — 帶有 README 的原始碼、每個版本的更新日誌、貢獻指南和安全指南、問題範本，以及每次推送時執行的自動測試（scripts/ci-units.sh）；docs/BETA.md 說明哪些功能是實驗性的，以及如何報告問題。 *Where:* GitHub 倉庫、docs/BETA.md、CHANGELOG.md。 *Since:* 2.477.0
- **模型目錄** — 下載各功能所需的模型（影片、影像編輯、放大、3D 模型、Viggle 等），大檔案可使用 Hugging Face token 和 Hugging Face CLI 下載。 *Where:* Settings > Models > Model catalog
- **節點包** — 安裝 ComfyUI 自訂節點包；任務開始時，缺少的節點會連同其所屬節點包一起列出。 *Where:* Setup > Node packs
- **本地 LLM** — 選擇模型、啟動和停止其伺服器、重新掃描資料夾；啟動時會自動選取正在執行的模型。 *Where:* Settings > LLM。 *Since:* 2.43.0
- **LLM token** — 即時估算提示詞的 token 數，並提供回覆預算滑塊。 *Where:* LLM tokens 面板（L）。 *Since:* 2.148.0
- **每次生成前釋放顯示記憶體** — 在混合生成影像、音樂和影片時，可避免大多數顯示記憶體不足的錯誤。 *Where:* Settings > ComfyUI
- **影片加速器** — 按影片風格啟用 Sage attention、Spectrum 和 Comfy Kitchen 加速，一鍵安裝。 *Where:* Settings > ComfyUI 以及影片風格。 *Since:* 2.116.0
- **為任意 ComfyUI 節點圖連線** — 載入工作流，將其轉換為 API 提示，新增你自己的開關、下拉式清單、滑塊和文字框，並把它們連線到節點圖中的數值。 *Where:* Settings > ComfyUI > Graphs。 *Since:* 2.120.0
- **節點圖模式** — 用你建立的控制項從 Generate 執行已連線的節點圖；其中的載入節點會自動從參考圖面板取得內容。 *Where:* Basic Settings > Graph。 *Since:* 2.120.0
- **工作流轉換** — 把 UI 工作流轉換為 API 提示（展開子圖以及 Set / Get 節點），現在使用 ComfyUI 自己的前端完成。 *Where:* Settings > ComfyUI > Graphs。 *Since:* 2.402.1
- **模型檔案匹配** — 工作流中指定的模型檔案會與你的 ComfyUI 中已有的檔案進行匹配，任務日誌會註明匹配結果。 *Where:* 每個任務。 *Since:* 2.345.0
- **3D 設定** — 參數化 3D 人體的引擎以及 Unreal Engine 橋接設定。 *Where:* Settings > 3D。 *Since:* 2.471.0
- **附加元件** — Settings ▸ Add-ons 列出可選引擎（YuE2 音樂、Viggle native）：每個引擎的用途、需求和大小，以及是否已安裝；可執行 ⤓ Install / ⟳ Reinstall / 🗑 Remove，日誌顯示在該分頁中。 *Where:* Settings ▸ Add-ons。 *Since:* 2.540.4
- **⟳ 重新安裝與安裝狀態** — 任何已安裝的內容都會顯示 ⟳ Reinstall（已下載的模型顯示 ⟳ Download again），點選會重新取得全部內容；安裝或下載進行時，其按鈕被停用，旁邊的狀態顯示目前步驟、百分比和秒數，結束後顯示 ✓ 或 ✗ 及原因。 *Where:* Settings（Add-ons、Audio、ComfyUI、Models、Extensions）、模型目錄、Civitai、LoRA 訓練器以及各面板的安裝按鈕。 *Since:* 2.601.0
- **從 GitHub 更新** — Settings ▸ General ▸ ⟳ Updates：檢查 GitHub 上是否有更新的版本（列出新的提交），⤓ Update now（git 複製的安裝會切換到 GitHub 的分支，並備份你修改過的檔案；zip 安裝則取得有變化的檔案），依賴清單有變化時執行 npm / pip，⟳ Restart now；啟動後會靜默檢查一次。 *Where:* Settings ▸ General。 *Since:* 2.540.5
- **整潔的應用資料夾** — 應用資料夾中只有 start.bat（+ package.json、README、LICENSE）；伺服器、工作程序、預設設定、安裝腳本和說明都位於 misc\ 中；從 zip 更新的安裝會在首次啟動時清理掉舊的副本（快捷提示詞會保留）。 *Where:* 應用資料夾。 *Since:* 2.591.0
- **安裝程式詢問你的硬體** — 安裝程式偵測不到時，會詢問顯示卡（從清單中選擇）、記憶體和 CPU；“Not right?” 可修改。 *Where:* 安裝程式的第一頁. *Since:* 2.519.0
- **安裝包** — Editor（無 AI）/ + small AI / + mid-size AI / Everything，按你的顯示卡推薦；安裝前即可看到你能使用哪些功能（✓ ~ ✗，可以以後再新增）以及下載量。 *Where:* 安裝程式的 Your package 頁面；setup-cli --packages. *Since:* 2.519.0
- **本機與安裝包** — 你的硬體、已安裝的安裝包、每種安裝包可使用的功能；✎ Not right?；⬆ 無需重新安裝即可升級到更大的安裝包。 *Where:* Settings ▸ Models. *Since:* 2.520.0
- **分組下載** — 每個模型組一個核取方塊，並顯示其檔案數量和大小。 *Where:* 安裝程式的模型頁面；Settings ▸ Models ▸ Model downloads. *Since:* 2.520.0
- **載入器跟隨模型檔案** — 風格的 .safetensors 或 .gguf 模型會自動使用匹配的 ComfyUI 載入器（Load Diffusion Model / GGUF 載入器）——GGUF 風格也能渲染 .safetensors 微調模型，反之亦然。 *Where:* 每個影像風格. *Since:* 2.523.0
- **無論模型在哪個 ComfyUI 資料夾中都能找到** — 風格的擴散模型如果放在 models/checkpoints（或其他子資料夾）中，會通過 Load Checkpoint / ComfyUI 列出的名稱載入，而不會報錯 "Value not in list"；不在任何資料夾中的模型會給出提示，說明應放在哪裡。 *Where:* 每個影像、影片和音樂任務. *Since:* 2.525.0
- **每個模型檔案都能在 ComfyUI 列出的位置找到** — 位於其他子資料夾中的文字編碼器、VAE、LoRA 和 ControlNet 會以 ComfyUI 中的名稱使用；完全不在任何資料夾中的檔案，會給出可下載它的模型目錄條目名稱。 *Where:* 每個任務；🩺 Style doctor. *Since:* 2.531.0
- **工作室中的附加元件** — 在 Settings ▸ General 中開啟或關閉 Face fix 和 ControlNet：關閉 = 隱藏且從不使用；開啟 = 顯示，且缺少的內容（節點包、模型）會自動下載到對應的 ComfyUI 資料夾——每次啟動時也會檢查；它們的 Add-ons 卡片列出了所有下載連結。 *Where:* Settings ▸ General / Settings ▸ Add-ons. *Since:* 2.593.0
- **🔑 API 金鑰加密儲存，更新後仍在** — Hugging Face、Civitai 和 RunPod 金鑰、遠端存取金鑰以及社群登入儲存在 settings/keys.json 中，每個單獨加密（AES-256-GCM，由 settings/keys.master 開啟）；更新和恢復預設值都不會動它們；custom.settings 不儲存任何金鑰。 *Where:* bitGen 資料夾中的 settings/（設定 ▸ 一般 中顯示）。 *Since:* 2.748.0
- **模型管理器能找到 ComfyUI 已有的內容** — 它會詢問正在執行的 ComfyUI 其模型資料夾在哪裡、下拉式清單裡有哪些內容，因此即使模型和 LoRA 不在 Settings 中設定的 ComfyUI 資料夾下（例如桌面版自己的資料夾，或 ComfyUI 命令列指定的 yaml），也能顯示出來。 *Where:* 🧩 Models. *Since:* 2.598.0
- **按鈕顯示正在進行的操作** — Install、Update、Start（隨後是 Loading the model）、Stop、Rescan、Scan folder 和 Save 會變成旋轉的 "…ing" 並顯示秒數，然後顯示 ✓ 或 ✗ 及原因。 *Where:* Settings > LLM 和 Save. *Since:* 2.596.0
- **彩色安裝過程，絕不看起來卡住** — 在安裝視窗的步驟、日誌和下載中，以及安裝腳本中，已完成顯示為綠色，正在安裝顯示為淺綠色（帶用時），警告為橙色，錯誤為紅色；長時間無輸出的步驟會說明它仍在執行、為何可能耗時較長，以及它並沒有卡住。 *Where:* 安裝視窗，install_all，start.bat. *Since:* 2.634.0
- **一個檔案完成安裝** — install_all.bat / install_all.sh / install_all.command：缺少 Git 和 Node.js 時自動安裝（Windows：還有 Python），將倉庫複製到該檔案旁邊，然後啟動工作室（首次啟動時安裝其餘部分）。 *Where:* 倉庫根目錄——只需下載該檔案. *Since:* 2.616.0
- **⤓ 更新 ComfyUI；啟動時檢查更新** — 就地更新 ComfyUI（使用便攜版自帶的更新程式，或 git + pip），可選 Newest 或 Stable 通道，由本應用啟動的 ComfyUI 會隨之重新啟動；啟動後在 GitHub 上檢查 bitGen Studio 和 ComfyUI，任一有新版本時狀態列顯示 ⬆。 *Where:* Settings ▸ ComfyUI ▸ ⟳ ComfyUI updates；Settings ▸ General ▸ ⟳ Updates ▸ Check for updates on startup。 *Since:* 2.573.0
- **無需設定即可使用已安裝 ComfyUI 的模型** — Settings 中未指定 ComfyUI 資料夾時，會自動查詢本機上的 ComfyUI（環境變數、應用旁邊、主目錄、Pinokio、Stability Matrix、各驅動器根目錄、ComfyUI Desktop），並在 Model manager 和 Basic Settings 中列出其檢查點和擴散模型；點選 Use this folder 即可將其設定下來。 *Where:* 🧩 Model manager；Basic Settings ▸ Model / checkpoint；Settings ▸ ComfyUI ▸ Folder。 *Since:* 2.622.0
- **模型路徑（extra_model_paths.yaml）** — 管理 ComfyUI 額外模型路徑的每個組：➕ 新建組（other_ui1、other_ui2 …，根據其 base 下的資料夾自動填充），更改 / 新增 / 刪除路徑（用 📁 選擇），重新命名，is_default，🗑 刪除組；檔案的其餘內容保持不變，並保留上一版的 .bak 備份；⟳ Restart ComfyUI。 *Where:* 🧩 Model manager ▸ 📁 Model paths。 *Since:* 2.580.0
- **⤒ 匯入並檢查 ComfyUI 工作流** — 任意儲存版 / API 版工作流：統計其圖片 / 影片 / 聲音輸入，將預覽節點改為儲存節點，報告缺失的節點和模型檔案，連線 Prompt / Negative / Seed / Steps / CFG / 尺寸 / 時長控制項，並繪製工作流圖；▶ Test run 使用測試輸入試執行——成功時儲存到 comfy_workflows/ 並附帶工作流圖，失敗時顯示 ComfyUI 的錯誤。 *Where:* Settings ▸ ComfyUI ▸ Graphs。 *Since:* 2.587.0
- **帶伺服器元件的可選擴充功能** — 擴充功能（ext/<id>/）可自帶伺服器程式碼（ext.json 中的 "server"），在啟動時掛載，且僅在其執行時顯示；Settings ▸ Add-ons 可從擴充功能的 zip 安裝（📦）和移除擴充功能。Team render farm 就是這樣一個擴充功能——因可能觸發防毒軟體而未包含在安裝 zip 中。 *Where:* Settings ▸ Add-ons ▸ Team render farm。 *Since:* 2.589.0
- **更新和退出時清理 ComfyUI** — ⤓ Update ComfyUI 會先執行 misc\clear-comfy.bat（結束所有 ComfyUI 程序、釋放 8188 埠、清除其快取）；退出時同樣執行，並結束所有 bitGen Studio 程序、關閉終端視窗。 *Where:* Settings ▸ ComfyUI（Clear ComfyUI completely when bitGen Studio exits）。 *Since:* 2.669.0
- **關於與致謝** — Settings ▸ About：版本號、Produced and Developed by Tim Paul、Programmer - Claude Opus 5.5，以及對所有使用了其程式碼、模型、工具和創意的專案的致謝（連結在瀏覽器中開啟）；Guide 的結尾也有同樣的致謝。 *Where:* Settings ▸ About。 *Since:* 2.642.0
- **渲染前檢查缺失的模型** — 渲染要載入的每個模型檔案（工作流的、樣式的，以及 Basic Settings 的）都會與 ComfyUI 模型路徑中已找到的模型檔案清單比對（misc/models_found.json，缺少某個名稱時重新生成）；對話方塊列出缺少的檔案及各自應放入的資料夾，⬇ Download 下載模型目錄中有的檔案後渲染自動開始，Cancel 則停止渲染；仍因缺少模型而停止的渲染會詢問是否下載（2.720.0）。 *Where:* 生成（圖片、影片、音樂）；🧩 Models ▸ ⟳ 重新生成清單。 *Since:* 2.719.0
- **僅在模型改變時釋放顯示記憶體** — 連續使用同一模型的渲染會把它留在顯示卡上（不解除安裝、不重新載入）；換用其他模型或發生顯示記憶體不足的錯誤時，會先釋放顯示卡；也可以像以前一樣每次生成前釋放。 *Where:* 設定 ▸ ComfyUI ▸ Free VRAM before a generation ▸ Free it。 *Since:* 2.722.0

### 社群、幫助和錯誤報告

- **💬 bitGen 社群** — 類似 Facebook 的小型聊天面板：用使用者 ID 加入，在共享的 Help 聊天室中提問，新增好友（需對方先接受），私聊，舉報 / 封鎖，管理員可以刪除訊息和封停用戶；伺服器為 PHP + MariaDB（倉庫中的 community/）。它是一個獨立的浮動面板（可浮動 / 停靠 / 作為分頁放入其他面板，位置會被記住 - 2.711.0）。 *Where:* 狀態列的 💬 Community。 *Since:* 2.710.0
- **社群：姓名 + 已驗證的郵箱** — 加入時需要填寫名字、姓氏和電子郵件地址（只有管理員能看到）；系統會向該地址傳送一個 6 位驗證碼，確認之後才會開放 Help 聊天室（可以 Send a new code，或更改地址）；封禁也會同時封禁該郵箱地址，因此被封禁的成員無法以新的使用者 ID 重新加入；老成員會在下次登入時被要求補充這些資訊。 *Where:* 💬 Community ▸ Join，⋯ ▸ Your details。 *Since:* 2.713.0
- **討論區** — tigerart.com.au 上的論壇，與 💬 Community 使用同一個帳戶：Help / Show your work / Ideas / General；成員發帖立即顯示，訪客可以閱讀和發帖（訪客的帖子需先經管理員批准）；管理員可以批准、拒絕、刪除和封禁，並能看到真實姓名。 *Where:* 💬 Community ▸ ⋯ ▸ Discussions，或 tigerart.com.au/discussions.php。 *Since:* 2.713.0
- **測試面板** — 某個版本需要做的測試，完成後逐項勾選（很多會自動勾選），可寫備註，💾 儲存日誌以便上傳。 *Where:* Settings ▸ General ▸ 🧪 Testing. *Since:* 2.518.0
- **錯誤報告** — Ctrl+Alt+Shift+B：視窗截圖（可用 ✏ / ▭ 標註）、標題、嚴重程度、出現位置、發生了什麼 / 預期結果、操作步驟（⤵ 錄製的點選和按鍵——絕不記錄輸入的文字），並附帶日誌、系統 + 設定（隱藏金鑰）、頁面錯誤和失敗的請求；💾 儲存為一個 .zip 以便傳送；以前的報告可 ⤓ / 🗑。 *Where:* 任意位置（Ctrl+Alt+Shift+B）；Settings ▸ General ▸ 🐞 Report a bug…. *Since:* 2.522.0
- **向社群傳送錯誤報告** — 📤 Save and send 將報告發布到網站的 Discussions ▸ Bug reports 下：已登入 💬 Community 時以你的身份釋出（立即顯示），未登入或勾選 ☑ Send anonymously 時匿名釋出（需管理員先稽核）；公眾可見標題和你寫的內容，日誌、設定、系統資訊和截圖僅管理員可見；管理員可設定其狀態，並將所有錯誤下載為一份清單。 *Where:* 🐞 Bug report ▸ 📤 Save and send；Earlier reports ▸ 📤. *Since:* 2.714.0
- **自動勾選的測試** — 🧪 測試清單中凡是應用偵測到已正常工作的專案都會被勾選並保留（auto ✓），重新啟動後依然有效。 *Where:* Settings -> General -> 🧪 Testing. *Since:* 2.532.0
- **🧪 測試模式** — 根據你目前所在位置推薦下一項測試（影像編輯器：模糊、畫筆、橡皮擦……），應用偵測到某項測試正常工作時詢問 'Did it work?' 並提供建議框，將你的回答和建議記錄在日誌中；關閉後不會自動勾選也不會彈出任何內容。 *Where:* Settings -> General；🧪 Testing 面板. *Since:* 2.534.0
- **加入社群時說明為什麼要郵箱驗證碼** — 加入表單（💬 Community 和網站）說明使用或下載 bitGen Studio 不需要成為會員 - 只有在社群裡交流才需要 - 並說明新會員用 6 位驗證碼確認郵箱，是為了防止垃圾註冊並確認加入的是真實的人。 *Where:* 💬 Community ▸ Join；tigerart.com.au ▸ Account。 *Since:* 2.764.4

## 生成影片

從單個提示詞到整部電影：提示詞面板、影片模型、參考圖、角色和 StoryBoard。

### 提示詞面板與生成

- **一個生成按鈕** — 按鈕下方的下拉式清單決定它生成什麼：影片、影像、音樂、語音、已連線的節點圖或對話回覆。 *Where:* 提示詞面板
- **生成、編輯、精修、填充、替換背景、移除** — 在 Image 模式下，選單列上的下拉式清單決定 Generate 對影像編輯器中的圖片做什麼，類似 Krita AI 外掛；Refine 帶有強度滑塊，按鈕上的文字會隨所選項變化。 *Where:* 提示詞面板的選單列。 *Since:* 2.541.0
- **參考圖或圖層** — 影像編輯器關閉時，Edit、Refine、Replace background 和 Compose 使用 References 面板中的圖片（Fill 和 Remove 不出現在清單中）；影像編輯器開啟時，它們使用選取的圖層或多個選取的圖層；一個標籤會顯示目前使用的是哪一種。 *Where:* 提示詞面板的選單列。 *Since:* 2.543.0
- **合成** — 用最多三張圖片合成一張圖片：可以是在影像編輯器中選取的圖層，也可以是 References 面板中的圖片。 *Where:* 提示詞面板的下拉式清單。 *Since:* 2.543.0
- **生成模式** — Ref（參考圖片）、F/L（首幀 / 尾幀）、Text 和 Swap。 *Where:* Basic Settings
- **一個提示詞生成多個任務** — 單獨佔一行的 /br/ 會把提示詞拆分成多個依次執行的任務。 *Where:* 提示詞框
- **按 Enter 最佳化提示詞** — 按 Enter 會把提示詞傳送給本地 LLM，由它進行改寫。 *Where:* 提示詞框
- **所有工具共用一個提示詞面板** — 影像編輯器的 AI、時間軸的 Fill、路徑圖層、AI 場景、3D 外觀、角色、環境和 VR 世界，都從提示詞面板取得文字。 *Where:* 按鍵 P。 *Since:* 2.419.0
- **負面提示詞面板** — 畫面中不能出現的內容，隨每次生成一起傳送；其狀態會顯示所選模型是否使用它，LLM 輸出的 "Negative:" 行也會放到這裡。 *Where:* 按鍵 2，或狀態列中的 Negative。 *Since:* 2.419.0
- **快捷提示詞** — 以第一行為名稱儲存提示詞，之後可從清單中再次選用。 *Where:* 提示詞面板的選單列。 *Since:* 2.451.0
- **生成進度** — 按鈕上方顯示執行中任務的步數，下方顯示進度列。 *Where:* Generate 按鈕
- **清空提示詞** — 只清空提示詞框。 *Where:* 提示詞面板的標題欄。 *Since:* 2.117.0
- **語音輸入** — Speak 通過麥克風錄音，並把識別出的文字新增到提示詞中。 *Where:* 提示詞面板。 *Since:* 2.87.0
- **⇄ 上一次設定** — 位於提示詞面板的影像 / 影片風格下拉選單旁：在目前風格和上一個風格之間切換；開啟 Override style 時，其 Basic Settings 數值和臨時 LoRA 也會一併恢復；儲存在 model_settings.tmp 中（2.683.0：應用自身更換風格時同樣有效；— none — / — template — 也計入）。 *Where:* 提示詞面板 ▸ ⇄。 *Since:* 2.680.0

### 提示詞對話與本地 LLM

- **提示詞對話** — 與本地 LLM 一起推敲創意；回覆中的提示詞會變成可以直接渲染的區塊。 *Where:* Prompt chat 面板。 *Since:* 2.85.0
- **儲存、載入和清除對話** — 對話以“主題 - 日期”的形式儲存，並按從新到舊排列；清除會清空視窗和模型的記憶。 *Where:* Prompt chat。 *Since:* 2.370.0
- **聊天文字大小** — 聊天頂部列的滑桿可將文字調為 70 %–200 %（儲存在此瀏覽器；雙擊恢復 100 %，Ctrl + 滾輪逐級調整） *位置:* Prompt chat 停駐窗的頂部列（3.133.0）
- **矩形圓角：鎖定 / 解鎖** — 鎖定時四個角顯示並使用同一數值（鎖定即統一為左上角的值，輸入會同時顯示在四個框中）；解鎖時每個角各自獨立；輪廓按鈕已從左側工具箱移除（F12 / 屬性列的 🖋 保留） *位置:* 圖像編輯器的屬性列（3.134.0）
- **更短的工具列** — ⊡ 縮放到選取範圍 與 ⤢ 符合螢幕（全部顯示）放進 🔍 縮放的彈出選單；油漆桶併入漸層組（G） *位置:* 圖像編輯器左側工具箱 — 右鍵或長按 🔍（3.135.0）
- **LLM 能看到你的參考圖** — 按托盤順序排列的圖片（附帶本地視覺模型生成的一行描述）、影片和聲音，讓它寫出帶有正確標籤的提示詞。 *Where:* Prompt chat。 *Since:* 2.354.0
- **針對模型編寫提示詞** — 選擇 LTX 或 Wan 風格後，LLM 會專門為該模型編寫提示詞。 *Where:* Prompt chat。 *Since:* 2.419.0
- **按模型的方式稱呼圖片** — 提示詞聊天和 ✨ Enhance 用所選模型讀取的方式稱呼參考圖片：MiniMax H3 用 <Picture 1>，LTX / Wan / PAN 2 用 picture 1，FLUX Klein 用 image 1，Qwen Image 2.1 用 <image1>，Fibo 用 <image_1>，Qwen Image Edit 用 Picture 1；回覆中的檔名會換成圖片編號；Image 模式也會發送圖片。 *Where:* 提示詞聊天；Prompt docker ▸ ✨ Enhance。 *Since:* 2.899.0
- **為 MiniMax H3 調整的語音提示詞** — 臺詞會被轉換為 H3 的對白語法，並帶上語言和音色；多餘的指令會被清理掉。 *Where:* 每次提示詞渲染
- **朗讀回覆** — 用所選聲音朗讀每條回答。 *Where:* Prompt chat。 *Since:* 2.87.0
- **長篇鏡頭清單** — 當要求的內容比一個片段更長時，LLM 會編寫一份可依次銜接的編號鏡頭清單。 *Where:* Prompt chat。 *Since:* 2.126.0
- **360 度與立體 VR 提示詞** — 當你提出要求時，LLM 會學習等距柱狀投影和左右並排立體的提示詞規則。 *Where:* Prompt chat。 *Since:* 2.118.0
- **WeVisOne-VL 視覺模型** — 騰訊的 WeVisOne-VL（基於 Qwen3-VL）作為提示詞面板的視覺模型：它能讀取圖片中的文字、計數和查詢物體，併為 LLM 描述圖片內容。可在下拉式清單中選擇 4B 或 2B；模型會下載到你的視覺模型資料夾。 *Where:* Settings > Add-ons > WeVisOne-VL. *Since:* 2.595.0
- **⟳ 更新 llama.cpp** — 檢視已安裝的 llama.cpp 版本以及是否有更新版本，並就地更新（LLM 和視覺伺服器會先停止；模型和設定保持不變）；進度直接顯示在原處。 *Where:* Settings > LLM. *Since:* 2.596.0
- **🎙 語音對話** — 像即時聊天一樣免手動與應用交談：它能聽懂你說的話（faster-whisper，本地執行，常駐載入），本地 LLM 會出聲回答並執行你的要求——提示詞、風格、Basic Settings、Generate、StoryBoard 場景、面板。 *Where:* 狀態列的 🎙 Voice（Ctrl+Alt+V）。 *Since:* 2.564.0
- **LLM 提示詞中的 LoRA 關鍵詞** — ✨ Enhance 和提示詞聊天會將所選 LoRA 的關鍵詞（觸發詞）寫入提示詞；LLM 遺漏的關鍵詞由 Enhance 補上。 *Where:* Prompt 面板 ▸ ✨ Enhance / 提示詞聊天。 *Since:* 2.581.0
- **🔁 比較 LLM** — 同一個提示詞依次由每個勾選的 LLM 回答，每條回覆顯示在聊天中各自的名稱下；✓ Use this one 將其設為答案，每一輪（請求、每條回覆、所做的選擇、耗時）都會被記錄，🏆 顯示每類工作（劇本、音樂影片、歌曲、圖片 / 影片提示詞、聊天）的最佳 LLM，附帶勝率、平均耗時及 CSV 匯出。 *Where:* 提示詞面板的選單列（🔁 ▾ 🏆）。 *Since:* 2.584.0
- **附加元件 ▸ LLM** — 聊天 / 寫作用的 LLM 集中在一個下拉框中（★ Qwen3.8 27B——用作你自己檢查點的基礎模型、Gemma 4 31B / 12B、Qwen3.5 9B、Qwen3 4B / 8B / 14B），下載到 LLM 資料夾；訓練器的 Qwen3.8 27B 基礎模型可在 32 GB 顯示記憶體的顯示卡上以 4-bit QLoRA 方式訓練。 *Where:* Settings ▸ Add-ons ▸ LLM；🎓 LoRA trainer ▸ Base model。 *Since:* 2.586.0
- **使用中 LoRA 的關鍵詞** — ✨ Enhance 和提示詞聊天只寫入 Basic Settings 臨時 LoRA 的關鍵詞（Override style 開啟時），或所選風格的 LoRA 的關鍵詞（關閉時）。 *Where:* Basic Settings ▸ Override style；該風格的 LoRA。 *Since:* 2.585.0
- **🌐 LLM 的網路搜尋** — 提示詞停靠窗的 🌐 讓聊天的 LLM 搜尋網路並閱讀頁面後再回答，並列出來源；設定 ▸ 常規中可選 Brave Search（預設關閉，金鑰加密）、你的 SearXNG 或 Wikipedia；只搜尋和閱讀——不下載、不安裝、不執行，不訪問本機或區域網地址，拒絕程式和壓縮包，去除指令碼，網頁內容視為不可信資料。 *Where:* 提示詞停靠窗 ▸ 🌐；設定 ▸ 常規。 *Since:* 2.885.0
- **🔎 SearXNG 與 ⬇ 下載** — 設定 ▸ 常規中一鍵在本機安裝 SearXNG（免費，無需金鑰，Windows 也可以），聊天搜尋覆蓋整個網路；讓聊天下載圖片、影片或聲音時儲存到 <專案>/web/downloads/ 並顯示在相簿中——只在你要求時、只下載媒體（按型別和開頭位元組檢查），絕不執行。 *Where:* 設定 ▸ 常規 ▸ 🌐；提示詞停靠窗 ▸ 🌐；相簿。 *Since:* 2.886.0
- **🧰 LLM 的檔案和命令** — 按下提示詞停靠窗的 🧰，聊天的 LLM 就在你選擇的一個資料夾中工作：自己列出、讀取和搜尋檔案，只有在你看過（更改顯示為紅 / 綠行，命令顯示其資料夾和時間限制）並點“是”之後才會更改檔案或執行命令；每個被更改的檔案都有備份，每次更改和命令都記錄在帶 ↶ 的日誌中；一次回答只能用網路或資料夾之一，所以網頁永遠無法更改你的檔案。 *Where:* 提示詞停靠窗 ▸ 🧰；設定 ▸ 常規 ▸ 🧰。 *Since:* 2.887.0
- **🎛 LLM 的應用操作和技能** — 按下提示詞停靠窗的 🎛，聊天的 LLM 就會替你操作應用：寫提示詞，選擇風格或基本設定的值，按下生成，新增或渲染故事板場景，顯示停靠窗（語音聊天的操作，在螢幕上完成）；技能 - 某類工作的指示（內建四個：影片提示詞、從故事到故事板、圖片、音樂影片）以及你在 設定 ▸ 常規 ▸ 🎛 技能 中自己建立的 - 在符合要求時載入；讀過網頁後從不使用。 *Where:* 提示詞停靠窗 ▸ 🎛；設定 ▸ 常規 ▸ 🎛 技能。 *Since:* 2.888.0

### 基本設定與影片風格

- **基本設定** — 模式、解析度、長寬比、秒數、步數、CFG、種子、格式、LoRA、ControlNet 和麵部修復。 *Where:* 按鍵 S
- **種子** — -1 表示隨機種子，填入數字則使用該種子，骰子按鈕重新隨機，另一個按鈕可使用上一次的種子。 *Where:* Basic Settings。 *Since:* 2.384.0
- **臨時 LoRA** — 在風格自帶的 LoRA 之上，為接下來的渲染額外新增的 LoRA。 *Where:* Basic Settings。 *Since:* 2.111.0
- **影片風格卡片** — 所選的影片風格，顯示其每個階段的模型、步數、CFG、編碼器、VAE、LoRA 和負面提示詞；在卡片上更換模型會儲存到該風格中。 *Where:* Basic Settings 頂部。 *Since:* 2.401.0
- **覆蓋風格** — 由 Basic Settings 決定所有影片模型（MiniMax H3、Wan、LTX）的步數、CFG、種子、模型和額外 LoRA。 *Where:* Basic Settings。 *Since:* 2.409.0
- **影片風格** — 每種模式儲存的一套模型和工作流，對分階段取樣的模型還包含各個階段；複製一個風格即可保留變體。 *Where:* Settings > Video。 *Since:* 2.110.0
- **🗂 基本設定的每個分頁保留自己的設定** — Ref、F/L、Text 和 Swap 各自記住格式、尺寸、秒數、步數、CFG、種子和模型；離開分頁時儲存，回來時恢復（重新啟動後仍保留）；Character chain 保留未儲存的輸入。 *Where:* 基本設定。 *Since:* 2.742.0
- **使用模型 / 使用臨時 LoRA** — 開啟“覆蓋風格”時，檢查點／影片模型上方和每個臨時 LoRA 列表上方各有一個勾選框：用風格自帶的模型傳送覆蓋設定，或在任一模型上加上或去掉你的 LoRA。 *Where:* 基本設定。 *Since:* 2.777.0
- **Basic Settings 的清單跟隨所選風格** — 圖片的 Checkpoint 和 LoRA 清單顯示圖片風格的模型系列和類型（image / image edit），影片的 Model 和 LoRA 清單顯示影片風格的（MiniMax H3、LTX、Wan）；無法判斷系列的檔案留在末尾並加標記；有一行說明顯示的內容，並帶 Show all；已選但不符合的檔案保持選取並加以說明。*Where:* Basic Settings. *Since:* 2.788.0
- **Basic Settings 的清單按位置篩選** — 圖片 Checkpoint、影片 Model 和每行臨時 LoRA 前面都有 All places / This computer / RunPod / OpenRouter（帶數量），在風格家族篩選之後；☐ Remote 和 Pod 行已移除（Pod 的檔案以 <pod>/<file> 選擇）；Model manager 的 Civitai info 和 Sync 在它的 Civitai 分頁中。*Where:* Basic Settings, 🧩 Model manager. *Since:* 2.797.0
- **風格家族清單不再區分圖片 / 編輯** — Basic Settings 的清單顯示風格家族的所有模型，圖片模型和編輯模型都包括（Klein 既能生成也能編輯圖片）。*Where:* Basic Settings. *Since:* 2.798.0
- **種子：🎲 隨機 / 📌 固定** — 種子旁的一個開關：Random = 每次渲染使用新種子，Fixed = 每次都使用旁邊的數字（輸入數字或用 ♻ 呼叫上次使用的種子會切換為 Fixed）。Basic Settings（影片和影像）以及每個風格（影像、影片、音樂）中都有——風格總能以自己的種子渲染。 *Where:* Basic Settings，Settings > Image / Video / Music styles. *Since:* 2.598.0
- **每個風格獨立的 Basic Settings** — 每個風格都會保留你上次與它一起使用的 Basic Settings（misc/basic_settings.tmp）：切換風格時，先儲存所離開風格的設定，再恢復新風格的設定；應用啟動時會開啟上次使用的風格及其設定。影片風格儲存除影像設定組以外的所有設定；影像風格儲存影像設定組。 *Where:* 任意風格清單（提示詞面板、Basic Settings 的風格卡片）. *Since:* 2.615.0
- **🔀 臨時 LoRA 的開關** — 在 Basic Settings 中新增的每個 LoRA（圖片、影片、ControlNet，以及影片停靠窗的 ⚙ 清單）都有開關：關閉後它仍留在清單中——包括權重，隨專案儲存——但不參與任何算圖（Generate、StoryBoard、角色、Pod）；隨時可以重新開啟；✕ 仍會刪除它。*Where:* Basic Settings ▸ Temporary LoRAs。*Since:* 2.931.0

### MiniMax H3

- **三種渲染方式** — 參考圖片（最多九張）、首幀 / 尾幀，或僅用文字，均帶原生聲音。 *Where:* Basic Settings 的模式
- **長片段無縫拼接** — 超過單次執行長度的片段會被拆分後再拼接起來。 *Where:* Seconds
- **長影片：串聯鏡頭（H3 Long Video）** — 30 秒的單次執行已停用（15 秒後會改變面孔）；超過 15 秒、沒有歌曲的場景會算圖為一組鏡頭，每個鏡頭都從上一個鏡頭的最後一格開始。 *Where:* StoryBoard 的 ⚙（Long video），或 H3 Long Video (40 s) 影片風格。 *Since:* 2.503.0 (2.872.0)
- **一鍵取得更多 ComfyUI 節點包** — 安裝或更新 KJNodes、Yusu H3 Unified 和 RH DLSS 5。 *Where:* Settings > ComfyUI > Video accelerators。 *Since:* 2.503.0
- **Veda 稀疏注意力** — 影片風格中可選的 MiniMax H3 加速器（On / Quality）：在其訓練尺寸下比標準注意力快約 2-3 倍，可一鍵安裝，其預測器在模型目錄中。 *Where:* Settings > Video styles；Settings > ComfyUI > Video accelerators。 *Since:* 2.536.0
- **根據盲測調整的 Veda 與 Spectrum** — Veda 會跳過提示詞描述打鬥、變形、爆炸或追逐的鏡頭（這類鏡頭省時不多，畫面還會變軟；☑ 動作鏡頭也使用 Veda 可保留），並取代 Long video 的低顯示記憶體注意力，而不再被跳過；Spectrum 在 12 步以上的執行中讓前 2 步和最後 3 步真實計算，使臉部保持清晰。 *Where:* 設定 ▸ 影片樣式 ▸ Veda 稀疏注意力 / Spectrum。 *Since:* 2.717.0
- **藉助參考圖讓渲染變為寫實** — 每個 Blender / Unreal 物件都會與一張參考圖片匹配，可按名稱匹配或手動指定。首幀由編輯模型藉助這些圖片變為寫實畫面，然後由 LTX 2.3 3DREAL 沿著渲染讓它動起來。 *Where:* 🟧 Timeline 的 Blender scene / UNREAL ▸ Render to Real，🖼 影像編輯器的 3D 和 Unreal 圖層。 *Since:* 2.540.0
- **圖片類型** — 把參考圖片標記為人物、面部、服裝、首幀或尾幀；標記首幀會把渲染切換為首幀 / 尾幀模式。 *Where:* References 面板。 *Since:* 2.340.0
- **True CFG** — CFG 大於 1 時會增加一次負向計算，只強化你的提示詞所新增的內容。 *Where:* Basic Settings。 *Since:* 2.366.0
- **H3 尺寸** — 選擇如何處理介於 H3 的 32 像素步長之間的尺寸：無條件捨去，或以更大尺寸渲染後再精確裁切回來。 *Where:* StoryBoard 設定。 *Since:* 2.380.0
- **以角色的聲音說出帶情緒的臺詞** — 每句臺詞都帶有自己的情緒，並用角色的複製聲音說出；較長的聲音片段會被裁切為 8 秒的樣本。 *Where:* StoryBoard 和提示詞
- **其他語言** — 在引號內加上語言標籤，這句臺詞就會用該語言說出。 *Where:* 提示詞
- **H3_Viggle 風格** — 由一段動作影片驅動動作，由一張圖片指定表演者。 *Where:* 影片風格清單。 *Since:* 2.352.0
- **MiniMax H3 的 16 GB 模式** — 在你的 H3 渲染中使用 DENO 的 R2V Turbo 8+2 方案：取樣前解除安裝文字編碼器，第一遍以你設定的尺寸執行 8 步，然後進行潛在空間放大（×1.0-2.0），再用稀疏注意力進行 2 步精修，並保留聲音；Auto 會為顯示記憶體 16 GB 或以下的顯示卡自動開啟，ComfyUI 缺少的部分會被省略並附上說明。 *Where:* Settings > ComfyUI > 16 GB mode；所需檔案位於 Settings > Add-ons > 16 GB mode。 *Since:* 2.708.0
- **FastH3 Omni** — 以 8 步完成 MiniMax H3 的參考圖生影片（FastVideo）：一種影片風格、一個 StoryBoard Workflow、一個負責下載的附加元件，以及在任何載入它的 H3 工作流圖上應用的配方（shift 12/3、VSA、8 步）。 *Where:* Settings ▸ Add-ons ▸ FastH3 Omni；StoryBoard ▸ Workflow ▸ FastH3 Omni。 *Since:* 2.573.0
- **π pi-H3 — 2 / 4 步的 MiniMax H3** — pi-H3 (2 steps) / (4 steps) 影片風格：Hansheng Chen 對 H3 FL2VA 模型的蒸餾版，無需 VAE 解碼即可產生影格（DWD）—— 文字、首影格和 / 或尾影格產生帶聲音的影片；使用 ComfyUI 中最好的稀疏注意力（Spark-Attn、Kijai 的 Sol-Attn，否則內建）；缺少轉接器時下載框讓你勾選要下載的內容（2 / 4 步、int8 / bf16、Kijai 的 Sol-Attn）。*位置：* 提示詞停靠欄 ▸ 影片風格、Settings ▸ Add-ons ▸ π pi-H3。*版本：* 3.5.0
- **SolarRenderer** — 結構影片（+ 首幀、六段式提示詞）-> 在 MiniMax H3 上以 4 步生成片段：節點包 + LoRA 作為附加元件提供，其工作流通過 ⤒ Import & check 匯入。 *Where:* Settings ▸ Add-ons ▸ SolarRenderer；Settings ▸ ComfyUI ▸ Graphs ▸ ☀ SolarRenderer。 *Since:* 2.588.0
- **🎞 H3 Long Video（40 秒及更長）** — 一個提示詞產生一段長的 MiniMax H3 影片：第一段是場景 + 風格，之後每段一個鏡頭，每個鏡頭從上一個鏡頭的最後一格開始，因此面孔和畫面流程保持一致；Characters: 段落保持每張面孔；可選 2K 處理。 *Where:* H3 Long Video (40 s) 影片風格、StoryBoard 的 ⚙ Long video、Settings ▸ Add-ons ▸ H3 Long Video。 *Since:* 2.872.0

### LTX 2.5 與 LTX 2.3

- **LTX 2.5 模式** — 文字、影像、首幀 / 尾幀、首幀 / 中間幀 / 尾幀、口型同步、首幀 / 尾幀口型同步、音訊轉影片以及影片轉影片（風格遷移）；Auto 會根據參考圖面板中的內容自動選擇。 *Where:* LTX 模式下拉式清單
- **⏱ 定時提示行（Prompt Relay）** — LTX 提示詞中的 `[0-2s] …` 行讓片段的每一段時間在同一次渲染中擁有各自的描述，不帶時間的行則覆蓋整個片段；⏱ 新增下一行。 *Where:* 使用 LTX 風格時的提示詞面板、StoryBoard 場景、時間軸的 AI 片段（Settings ▸ Add-ons ▸ Nougan Nodes）。 *Since:* 2.592.0
- **過渡 LoRA** — 在畫面之間過渡的模式會自動啟用它。 *Where:* Transition 下拉式清單
- **官方範本** — 文字、影像和首幀 / 尾幀使用 ComfyUI 自己的範本執行，只用內建節點。 *Where:* LTX 2.5 風格。 *Since:* 2.401.5
- **StoryBoard 上的 LTX** — 每張場景卡片決定其模式，可以使用也可以不使用故事板的歌曲。 *Where:* StoryBoard Workflow
- **LTX 2.3 模式** — 文字、影像、首幀 / 尾幀以及 3D 渲染轉寫實。 *Where:* LTX 2.3 風格。 *Since:* 2.402.0
- **3D 渲染轉寫實（3DREAL）** — 來自 Blender、遊戲或任何 CG 片段的渲染會變成照片級寫實畫面，同時保持相同的佈局和鏡頭運動；有 strong v2、strong 和 light 三種變體。 *Where:* 帶參考影片的 LTX 2.3。 *Since:* 2.402.0

### Wan 2.1 與 Wan 2.2

- **Wan 模式** — 文字、影像轉影片、首幀和尾幀，以及角色參考（VACE）。 *Where:* Wan 風格
- **自動建構節點圖** — bitGen 用 ComfyUI 自己的節點建構 Wan 節點圖，並按名稱選取正確的模型檔案。 *Where:* Wan 風格
- **24 fps 輸出** — Wan 的 16 fps 通過運動插幀提升到 24 fps，以便與你的其他片段銜接；參考圖面板中的第一個聲音會鋪在畫面下方。 *Where:* Wan 渲染

### PAN 2

- **🎬 PAN 2（MBZUAI 的世界模型）** — 一種影片風格：用平常的話寫下發生的事情（或在參考停靠窗中放一張首幀圖片），PAN 2 就會生成影片 - 24 fps，預設 10 秒，最長 20 秒，按 1248 × 704 訓練；LLM 用 PAN 2 自己的改寫方針把你的話寫成 PAN 2 專用的結構化描述（一行提示詞會變成雜訊），經過檢查，LLM 沒有回應時則簡單包裝；PAN 2 的固定負面提示詞，加上 ⊖ 中的詞；參考停靠窗的第一個聲音鋪在下面。在 ComfyUI 自帶的節點中執行（0.46.0 或更新）；設定 ▸ 附加元件 ▸ PAN 2 會下載 int8 模型（32 GB 顯示卡）或 bf16（80 GB 以上）、Qwen3.5 9B 文字編碼器和 Wan 2.2 VAE。 *Where:* 提示詞停靠窗中的 PAN 2 影片風格；設定 ▸ 附加元件 ▸ PAN 2。 *Since:* 2.890.0
- **🧩 PAN 2 的提示詞用 JSON** — PAN 2 影片風格旁的 { } JSON 讓 LLM 根據你的話（和首幀圖片）把 PAN 2 的 JSON 描述寫進提示詞框，帶縮排，可閱讀或編輯；提示詞還不是 JSON 時，生成會自動這樣做，然後傳送 JSON。 *Where:* 選取 PAN 2 影片風格的提示詞面板。 *Since:* 2.891.0

### 參考圖

- **參考影片與聲音** — 參考渲染可各附帶最多三個影片和聲音；需要時會自動在工作流中新增缺少的插槽。 *Where:* References > Video 和 Sound。 *Since:* 2.353.0
- **選擇參考影片的幀** — 迴圈播放的預覽、可縮放的膠片條和選擇框；Apply 會精確裁出這些幀。 *Where:* References > Video
- **向後追加 / 向前追加** — 渲染一段新的部分，從影片的最後一個影格開始（或在其第一幀結束），再與原影片拼接，始終以首幀 / 尾幀方式進行。 *Where:* 影片的 Use 下拉式清單。 *Since:* 2.388.0
- **時間軸捕獲** — 任意圖層上播放頭所在的幀都可以成為首幀、尾幀或參考圖。 *Where:* 時間軸的捕獲按鈕。 *Since:* 2.117.0
- **Qwen Image 2.1 讀取參考圖面板** — 圖片按順序傳送，並根據其類型在提示詞中命名。 *Where:* 影像生成。 *Since:* 2.340.0
- **參考圖描述** — 每張參考圖片、每個參考影片和聲音下方都有一段簡短描述，隨專案和分組儲存，用於對映行、提示詞對話和 ✨ Enhance；另有牆 / 地板 / 家具 / 燈光等圖片類型。 *Where:* References 面板。 *Since:* 2.539.0

### 角色、地點與環境

- **角色** — 名稱、詳細資訊、角色設定圖（正面 / 側面 / 背面）和一段聲音片段；它的 @標籤 會把設定圖和聲音帶入提示詞。 *Where:* StoryBoard > Characters
- **從一張圖片建立角色** — 上傳一張照片或渲染圖，即可生成參考設定圖。 *Where:* 從圖片新建按鈕
- **演員** — 選擇目前場景中有哪些角色出場。 *Where:* Actors 按鈕
- **服裝與身份模型** — 服裝條目跟隨角色；每個角色都保留一個數據集資料夾，用於身份模型。 *Where:* 角色
- **360 度環境** — 以全景圖形式呈現的地點，帶有攝影機和場景範圍，並投影為平面檢視以保持畫面連貫。 *Where:* StoryBoard > Environments。 *Since:* 2.142.0
- **🪪 用 H3 Character Sheet Designer 製作角色設定表** — 一張圖片變成最多 13 個檢視（臉部、全身、服裝、手、腳）的參考設定表，可加部點陣圖片、部位備註和檢視指令，生成前先顯示佈局，由 ComfyUI 中的 MiniMax H3 Image 繪製；取代姿勢表。*Where:* StoryBoard ▸ 🖼 NEW（Character creator）▸ 🪪 Character sheet；設定 ▸ 附加元件 ▸ H3 Character Sheet Designer。*Since:* 2.870.0
- **✨ 在設定表標籤裡生成角色圖片** — 描述角色、選一個影像風格並點 ✨ Generate：圖片會在設定表的畫布中開啟，可直接拖框並生成設定表；勾選 Override style 時用這個風格自己的 Basic Settings 渲染。*Where:* StoryBoard ▸ 🖼 NEW（Character creator）▸ 🪪 Character sheet，在 📂 Load picture 下面。*Since:* 2.871.0
- **🧍 用於角色設定表的 3D 人體模型** — bitGen Studio 自己的解剖學比例人體模型（男性 8 頭身 / 178 cm，女性 7.5 頭身 / 165 cm，自然的 A 字姿勢）作為設定表的姿勢和鏡頭角度參照（2.934.0——角色來自你載入或生成的圖片）。 *Where:* Character creator ▸ 🪪 Character sheet ▸ 🧍 Mannequin…。 *Since:* 2.873.0
- **🪪 你自己的人體模型和設定表範本** — 加入你自己的人體模型圖片（🧍 Mannequin… ▸ Your mannequins），並上傳一張完成的角色設定表作為 Template：新的設定表遵循它的佈局——面板、檢視、姿勢、構圖——而角色來自你的圖片；所有專案都能用。 *Where:* Character creator ▸ 🪪 Character sheet。 *Since:* 2.874.0
- **🧍 角色設定表用的展示人體模特兒** — 🧍 Mannequin… 的男性和女性現在是黑色背景上的白色亮光展示模特兒：真實的人體（MakeHuman 開放的 CC0 基礎網格——肌肉型男性 182 公分，苗條女性 171 公分），雙臂垂於身側，臉部柔化，在攝影棚柔光箱下算圖；每個都有完整的參考表——正面、側面、背面、兩側、頭部正面 / ¾ / 背面、軀幹、軀幹側面、臀部、手掌、手背、手側面、腳底、腳背和腳側面。3D 身體（static/mannequins/mesh，也有 OBJ）就是即將推出的服裝設計器為其穿衣的身體。*Where:* Character Creator ▸ Sheet ▸ 🧍 Mannequin…。*Since:* 2.928.0
- **✨ 逼真的展示模特兒** — 在 🧍 Mannequin…（選擇男性或女性）旁邊，✨ Lifelike 讓電腦上的編輯風格（所選圖片風格能編輯時用它，否則用第一個——Qwen Image Edit、FLUX Kontext、P-H3 Edit …）把 3D 模特兒的正面、側面和背面重新畫成白色亮光玻璃纖維商店模特兒的照片——光滑無臉的蛋形頭部、雕塑般的身體、黑色背景——保持姿勢、比例和鏡頭；三個視圖並排合成一張參照表放入「Your mannequins」（「Lifelike male mannequin - front, side, back」），成為設定表的參照（2.934.0），每個視圖也在圖庫中。*Where:* Character Creator ▸ Sheet ▸ 🧍 Mannequin… ▸ ✨ Lifelike。*Since:* 2.929.0
- **🪪 影像編輯器圖示列中的角色設定表** — ✨ Create 之後的純圖示 🪪 無需前往 StoryBoard 即可開啟 Character Creator 的設定表對話框（🧍 Mannequin…、✨ Lifelike、▶ Generate sheet）；也可從 File ▸ 🪪 Character Sheet… 開啟。*Where:* 影像編輯器 ▸ 圖示列。*Since:* 2.930.0
- **👗 服裝設計器 - 依尺寸製作縫紉紙型** — 選擇一種服裝（T 恤、長袖上衣、背心、連帽衫、修身連衣裙、太陽裙、A 字裙 / 鉛筆裙 / 層次裙、長褲、短褲、連身褲）或用文字描述（由 LLM 選擇設定；沒有 LLM 時 bitGen 自己讀懂文字），用 GarmentCode 自己的設定（滑桿、核取方塊和清單）修改（每次修改後稍等片刻即重新產生），並查看依女性或男性展示模特兒的尺寸——或你自己的身高、胸圍、腰圍和臀圍——製作的縫紉紙型；⤓ 依實際尺寸輸出 PDF：A4 / Letter / A3 頁面，裁邊後拼貼（10 公分測試方塊、頁面拼圖、帶字母的對位記號——A 縫 A、布紋線、含或不含縫份），或在影印店列印的一張 A0；你的服裝儲存在專案中。Settings ▸ Add-ons ▸ Garment designer 安裝 GarmentCode（MIT，不需顯示卡）。*Where:* Character Creator ▸ Sheet ▸ 👗 Garment…；影像編輯器 ▸ 圖示列的 👗 / File ▸ 👗 Garment Designer…。*Since:* 2.932.0
- **🧍 把服裝披掛到模特兒身上** — 在服裝設計器中，🧍 Drape on the mannequin 用 Blender 自己的布料模擬把紙型的各片縫合起來，披掛到展示模特兒身上（手臂抬起，與袖子的裁剪方式一致）：選擇布料（棉、針織、絲綢、牛仔布）和顏色，得到正面、側面和背面視圖，→ References（用於 Edit、影片），🧊 把穿好衣服的模特兒作為影像編輯器中的 3D 圖層，⤓ 把披掛好的服裝匯出為 OBJ。每次披掛都會說明合身程度——縫線是否閉合、是否下滑、是否進入身體。上衣和裙子效果很好；長褲和無袖修身上身可能會下滑（發生時會說明）。需要 Blender。*Where:* 服裝設計器 ▸ 🧍 Drape on the mannequin。*Since:* 2.933.0
- **🧍 模特兒設定表是參照** — 在角色設定表編輯器中選擇 🧍 Mannequin…（男性、女性或你自己的）不再把模特兒當作角色：它的參照表是新設定表遵循的對象——面板、姿勢和鏡頭角度，畫在 Layout 框中（Template ▾ 也會顯示；選擇範本會把它放到一邊）——角色來自你 📂 載入或 ✨ 生成的圖片；▶ Generate sheet 需要這張圖片。bitGen 自己的模特兒會勾選其參照表中的視圖。Dress it 已移除。✨ Lifelike 把正面、側面和背面並排合成一張參照表。*Where:* Character Creator ▸ Sheet ▸ 🧍 Mannequin…。*Since:* 2.934.0

### StoryBoard（場景板）與電影

- **建立劇本** — 描述一個故事，LLM 就會寫出各個場景，並讓角色說出各自的臺詞。 *Where:* 提示詞面板
- **場景數量** — 輸入場景數量，或交由專案、你的要求或 LLM 來決定。 *Where:* StoryBoard
- **每個場景如何銜接** — Ref（新鏡頭）、First（精確地從上一鏡次的某一幀開始）、Cont（該幀加上角色設定圖）、Trans（從該幀過渡到新地點）。 *Where:* 每張場景卡片
- **渲染單個場景或所選場景** — 渲染在後臺繼續進行，你可以同時編輯。 *Where:* 場景的播放按鈕、Render selected
- **膠片條** — 點選某個鏡次中的一幀，即可將其設為下一個場景的首幀。 *Where:* 每個鏡次下方
- **鏡次欄** — 觀看、保留、重做、更換角色或放大某個鏡次。 *Where:* 故事板下方
- **製作首幀** — Qwen Image 2.1 根據角色、地點和道具製作場景的開場畫面。 *Where:* 場景的 First / Last 插槽。 *Since:* 2.337.0
- **合成影片** — 按場景順序把已渲染的鏡次拼接成一部影片。 *Where:* StoryBoard 的選單列
- **場景下拉式清單** — 以下拉式清單形式呈現的故事板，帶有可顯示每個場景狀態的場景選擇器。 *Where:* StoryBoard。 *Since:* 2.391.1
- **場景進度** — 每張卡片上顯示 "rendering step n of total"，並帶有進度列和時間。 *Where:* 場景卡片。 *Since:* 2.391.1
- **渲染設定** — 尺寸、步數、LoRA、加速器、放大器和尾幀。 *Where:* StoryBoard 的設定按鈕
- **場景種子** — 每個場景隨機，或所有場景使用同一個種子；每張卡片都有自己的種子框。 *Where:* StoryBoard 設定。 *Since:* 2.384.0
- **渲染尺寸** — 優先使用 StoryBoard 的設定，否則使用 Basic Settings，再否則使用應用預設值；任務備註會註明使用的是哪一個。 *Where:* StoryBoard
- **StoryBoard 圖片** — 用任意影像模型根據每個場景的提示詞生成一張圖片，並使用角色設定圖、地點和參考圖；可將其用作首幀或尾幀。 *Where:* StoryBoard 工具列。 *Since:* 2.456.0
- **生成所有缺失的圖片** — 渲染每一張尚未生成的場景圖片。 *Where:* StoryBoard 工具列。 *Since:* 2.456.0
- **資訊行** — StoryBoard 的最新訊息，滑鼠懸停時顯示全文。 *Where:* StoryBoard 底部。 *Since:* 2.391.0
- **動作插槽** — 使用 H3_Viggle 時，每個場景可接收一段動作影片。 *Where:* 場景卡片。 *Since:* 2.352.0
- **使用其他場景的圖片；以 🅰 Picture A 生成首幀** — 場景選擇器的 🎬 Scenes 分頁（每個場景自身的圖片）和 🎞 Clips（任意鏡次的幀）；✎ First frame 以選定的 Picture A 為起點（保留風格、構圖和姿勢），置於新的地點或全域提示詞設定的地點，指令由 LLM 編寫（🤖 Write）。 *Where:* StoryBoard 場景卡片。 *Since:* 2.563.0
- **StoryBoard 網格；🎞 編寫故事板** — 場景以類似 Model manager 的卡片排列在網格中，用 ➜ 指向下一個場景，點選可開啟完整的場景卡片；LLM 編寫各個場景，每個場景都會以其故事板圖片作為起始（First）幀。 *Where:* StoryBoard（▦ / ☰、🎞 Write storyboard、☑ Start on it）。 *Since:* 2.565.0
- **由 LLM 編寫的 StoryBoard 圖片** — 🖼 將場景發回給 LLM，為其開場幀編寫圖片提示詞，並以角色設定表和上一個場景的最後一個影格（若該場景已有鏡次）作為參考圖；📁 更換圖片（其他場景的圖片、某個鏡次的幀、專案圖片或檔案）；圖片在網格中鋪滿整張卡片。 *Where:* StoryBoard ▸ ▦ 網格 ▸ 卡片的 🖼 / 📁；工具列上的 ☑ LLM writes it / ☑ Previous last frame。 *Since:* 2.568.0
- **更快的首幀（Auto）+ Qwen Image 2.1 Turbo8** — 場景卡片的 ✎ 首幀預設為 Auto：已安裝時用 Qwen Image Edit 2511 以 4 步生成（Apache 2.0——可以商用），超過三張圖片時用 Qwen Image 2.1 edit；新的 Qwen Image 2.1 edit Turbo8 樣式讓 Qwen 2.1 只需 8 步而非 25 步（Qwen Research License——非商業）。 *Where:* 場景卡片 ▸ ✎ 首幀 ▸ 樣式；設定 ▸ 模型 ▸ 模型目錄。 *Since:* 2.717.0

### 音樂影片與口型同步

- **載入歌曲** — 歌曲開啟後，其波形會自動分段；每段對應一個場景。 *Where:* StoryBoard 的 Audio
- **建立音樂影片** — 編劇把歌曲的各個分段用作場景，並讓角色演唱。 *Where:* 提示詞面板
- **逐場景口型同步** — 每個場景對自己所對應的那段歌曲進行口型同步。 *Where:* 音樂影片故事板
- **由轉錄文字決定** — 歌曲帶時間戳的轉錄文字決定哪些場景需要演唱，並把歌詞放入提示詞。 *Where:* 音樂影片故事板。 *Since:* 2.356.0
- **場景對齊歌曲時間** — 每個鏡次都會放到時間軸上其對應歌曲部分開始的時間點。 *Where:* Timeline 設定
- **橋接場景** — 歌曲分段之間的短過渡，可由模型渲染，也可繪製為標準轉場。 *Where:* 歌曲條的 Transition 選項
- **✂ 歌曲剪下時長** — StoryBoard 歌曲條可按任意間隔自動剪下（2-60 s；29.9 = 每個場景一次 Long video 執行）；已鎖定的段落保持不變；設定會被記住。 *Where:* 歌曲條的選單列 ▸ ✂ [s]。 *Since:* 2.573.0

### 角色替換

- **替換影片中的角色** — 在現有影片中換上一個新人物；表演、鏡頭、背景和聲音都保持不變。 *Where:* Basic Settings > Swap
- **替換鏡次** — 把已渲染場景中的角色替換到它的下一個鏡次中。 *Where:* 鏡次欄
- **替換對話方塊** — 適用於整部電影：載入任意長度的影片，自動分段，逐段替換，保留併合成。 *Where:* StoryBoard 的 Swap 按鈕
- **替換品質** — Full、Best 或 Fast。 *Where:* Swap 對話方塊。 *Since:* 2.336.0
- **編寫提示詞** — 視覺模型和 LLM 根據圖片和影片編寫替換提示詞。 *Where:* Swap 對話方塊。 *Since:* 2.335.0
- **LTX Ripple 引擎** — 生成一張帶有新角色的首幀，並將其貫穿整個片段。 *Where:* Swap 對話方塊的 Engine。 *Since:* 2.339.0
- **Viggle 引擎** — 通過 ComfyUI 執行的 Viggle-Animate，或 bitGen 自己的原生引擎，後者在各分段之間始終保持模型已載入。 *Where:* Swap 對話方塊的 Engine。 *Since:* 2.344.0
- **多個首幀** — 每個分段最多生成四個首幀，再從中選擇一個。 *Where:* Swap 對話方塊。 *Since:* 2.348.0
- **安全模式** — 出現黑屏的鏡次會在關閉所有可能導致黑屏的選項後重新渲染。 *Where:* Swap 對話方塊的設定。 *Since:* 2.350.0
- **OpenJutsu 引擎** — D3voz 的 OpenJutsu 工作流程：SAM 3.1 追蹤人物（1-4 個帶角色的人，或要更換、移除、作為背景的物體），灰色人體模型傳遞動作，MiniMax H3 只重繪這些部分；每段最長一分鐘；👁 檢查遮罩、🎨 修正顏色和可選的 🙂 修正臉部（非商業 / AGPL-3.0 模型）。*位置：* Swap 對話框的 Engine ▸ OpenJutsu；Settings ▸ Add-ons ▸ OpenJutsu swap。*版本：* 2.949.0
- **VR 替換** — 通過虛擬攝影機替換 360 度或 180 度影片中的人物；立體雙眼畫面根據深度重建。 *Where:* Swap 對話方塊的 VR 一行

### VR

- **VR 世界** — 把表演者置於 360 度或 180 度圖片之中：調整攝影機朝向，新增表演者的圖片、聲音和提示詞，並帶 VR 後設資料進行渲染。 *Where:* StoryBoard 的 VR World 按鈕
- **鎖定背景** — 表演者以外的區域，雙眼都直接顯示圖片本身。 *Where:* VR World
- **🌐 用圖片產生 360 度全景** — 把一張或多張圖片放到球面上（拖曳來轉動位置，滑鼠滾輪決定它佔視野的多少）；其餘部分由 Qwen Image 2.1 加社群的 360 度外擴 LoRA（研究授權：非商業）填充成一張無縫的 360 度圖片。結果以新圖片開啟；↔ 修復接縫 重新填充左右接縫，🌐 環顧 從內部觀看，🥽 用於 VR 世界 把它設為 VR 世界的場景。*位置：* 影像編輯器 - 影像 ▸ 🌐 360 Panorama…。*版本：* 2.971.0

### 放大與增強

- **SeedVR2 放大** — 把影片放大到 720p-4K 或按倍數放大，支援顏色匹配、時間分段和降噪。 *Where:* 預覽欄。 *Since:* 2.400.0
- **⏫ 圖片的 Enhance** — 點擊一張圖片（圖庫的 Images、Image 素材、參考面板），⏫ Enhance 就會放大它：×2–×4 或短邊 1080–2160 px，可用 SeedVR2（恢復細節）、ComfyUI 的 models/upscale_models 中的放大模型，或不需要 ComfyUI 的 Lanczos；結果是圖庫中的 PNG。 *Where:* 提示詞面板的 ⏫ Enhance。 *Since:* 2.733.0
- **DLSS 5 增強、放大與幀生成** — 對影片進行 NVIDIA DLSS 5 神經渲染（default / natural / cinematic），放大到 1x DLAA、1.5x-3x 或 1K-8K，並可選用幀生成，最高可達原幀率的 6 倍；僅限 RTX 顯示卡。 *Where:* 預覽欄的 ⚡ DLSS 5，以及故事板上 StoryBoard 的 ⚙ Upscaler。 *Since:* 2.504.0
- **RTX VFX 影片精修** — 對影片進行 NVIDIA RTX Video Super Resolution 處理，可選先進行一遍 Deblur，再進行一遍 High Bitrate（預設 A：VSR；預設 B：先 Deblur，再 High Bitrate；或自行選擇處理步驟），縮放 1x-4x，每次處理一批幀；適用於 Windows 上的 RTX 顯示卡，通過 DENO ComfyUI 節點實現。 *Where:* 預覽欄的 ✨ RTX VFX、StoryBoard 的 ⚙ Upscaler，以及用於安裝的 Settings > ComfyUI > Video accelerators。 *Since:* 2.708.0
- **RelayVSR 放大** — 在 ComfyUI 內建節點中執行的一步影片放大器：x2（用 MiniMax H3 片段訓練）或 x4，auto 會選擇能達到所選尺寸的那一對；正好 1920 × 1080（先覆蓋再裁切）或任意尺寸，保留原來的聲音。 *Where:* 預覽欄的 🔁 RelayVSR、StoryBoard 的 ⚙ Upscaler，檔案在 Settings > Add-ons > RelayVSR。 *Since:* 2.728.0
- **增強所選影片** — 為你最後點選的影片開啟放大器。 *Where:* 提示詞面板。 *Since:* 2.401.0
- **在故事板上放大** — 把你滿意的鏡次送入 StoryBoard 的放大器，或以放大解析度使用 SeedVR2 處理；也可以選擇放大每一次渲染。 *Where:* StoryBoard 設定

### 音效（SFX 面板）

- **新增聲音和影片** — 音訊檔案以及影片檔案中的聲音，以 48 kHz WAV 格式儲存。 *Where:* SFX 面板
- **剪輯聲音** — 在波形上選擇，設定固定時長框，保留或刪除所選部分（帶無爆音的淡入淡出），可復原。 *Where:* SFX 面板
- **傳送到相簿和素材** — 每次剪輯的結果都會複製到相簿；也可以將其傳送到 Sound 素材。 *Where:* SFX 面板

## 影像

根據文字和參考圖生成靜態圖片，支援 ControlNet 引導、面部修復和 AI 編輯。

### 影像生成

- **影像風格** — FLUX.2 Klein、SDXL、Pony、Illustrious、Z-Image、Qwen Image 等，每種風格都是一套已儲存的工作流、模型組合和 LoRA 堆疊。 *Where:* Settings > Image. *Since:* 2.66.0
- **自動啟動 ComfyUI** — ComfyUI 未執行時，Generate Image 會自動啟動它。 *Where:* Generate. *Since:* 2.73.0
- **來自 ComfyUI 的模型下拉式清單** — 模型、VAE、編碼器和 LoRA 欄位只列出 ComfyUI 實際能載入的檔案。 *Where:* Settings > Image. *Since:* 2.71.0
- **一次生成多張** — 每按一次最多生成八張圖片。 *Where:* Generate
- **🩹 修復 / 還原照片** — 一個按鈕即可把提示詞面板切換為 🖼 Image + ✏ Edit，並在提示詞中填入修復指令（修復劃痕、灰塵、汙漬、褪色、雜訊和模糊，保留人物、面部和構圖）；提示會說明 Edit 使用的是哪張圖片（References 面板中的圖片，或影像編輯器的圖層）；Ctrl+點選直接開始修復，Shift+點選則在修復的同時為黑白照片上色（2.655.0）。 *Where:* 提示詞面板的左欄. *Since:* 2.654.0
- **影像編輯風格** — 根據最多三張參考圖編輯圖片（FLUX.2 Klein edit），使用 Qwen Image 2.1 edit 時可用更多參考圖。 *Where:* 影像模式下的 Generate. *Since:* 2.69.0
- **FLUX 3 Image Klein** — Black Forest Labs 的 5.6B 開放模型，提供三種風格：distilled（快速）、base（cfg 3.5）和 edit（最多 4 張參考圖）；參考圖面板中有圖片時，文生圖風格會自動切換到編輯圖。 *Where:* 影像風格下拉式清單；模型在 Settings > Setup 中取得. *Since:* 2.502.0
- **Krea 2** — Krea 的 12B 開放影像模型，提供四種風格：Turbo（8 步）和 Raw（52 步，帶負面提示詞），各有 safetensors 和 GGUF 兩種格式。 *Where:* 影像風格. *Since:* 2.516.0
- **Anima** — CircleStone Labs 的 2B 動漫 / 插畫模型，提供兩種風格（Aesthetic v1.1、Base v1.0；30 步，cfg 4）。 *Where:* 影像風格. *Since:* 2.517.0
- **🩺 風格診斷** — 一鍵用每種影像風格生成一張小測試圖（Quick：512 × 512，4 步；或 Real），並顯示通過 / 失敗表格：失敗的日誌行及處理方法（ComfyUI 未列出的模型及其應放入的資料夾、缺少的節點包、ComfyUI 未執行、顯示記憶體不足、檔案損壞、文字編碼器不匹配）。■ 停止，↻ 重測單項，⤓ 將報告匯出為 .md。 *Where:* 選單列中的 🩺. *Since:* 2.527.0
- **編輯影像模式只顯示編輯風格** — 影像編輯器開啟時，影像風格下拉式清單只列出能夠編輯圖片的風格，關閉編輯器後恢復你原來的選擇。 *Where:* 提示詞面板. *Since:* 2.502.0
- **用任意風格 + 它的基本設定 Change style** — 影像預覽中 🎨 Change style 旁邊：風格下拉式清單（提示詞的風格或任意影像風格）和 ☐ Basic Settings（該風格上次的步數、CFG、種子和檢查點）；只在顯示圖片時出現。*Where:* 影像預覽。*Since:* 2.805.0
- **MOSS-Image** — OpenMOSS 的 5B 影像模型，提供兩種影像風格（SFT、Base）；Settings ▸ Add-ons ▸ MOSS-Image 會將你勾選的模型、文字編碼器和 VAE 下載到 ComfyUI 中，並檢查 ComfyUI 版本是否足夠新。 *Where:* Settings ▸ Add-ons；Settings ▸ Image（各風格）。 *Since:* 2.566.0
- **NitroFusion2 圖像** — 把 Z-Image-Turbo 蒸餾到 1-2 步：一步就有清晰的文字和細節；三個風格（1 步、配合去蒸餾 LoRA 的 2 步、適合小顯示卡的 GGUF），cfg 1，無負面提示詞。 *Where:* Image 停駐欄的風格，檔案在 Settings > Add-ons > NitroFusion2。 *Since:* 2.729.0
- **Fibo 2.0（編輯，低顯示記憶體）** — Bria 的 8B 模型，提供兩種影像風格：Edit Turbo（4 步指令編輯）和 Dev（文生圖 + 編輯）；最多 4 張圖片 <image_1>..；w4a8 或 GGUF Q4_0 檔案適用於約 8 GB 顯示記憶體的顯示卡；從 Settings ▸ Add-ons ▸ Fibo 2.0 下載（CC BY-NC 4.0）。 *Where:* image editor ▸ ✨ AI ▸ Edit；Settings ▸ Image。 *Since:* 2.582.0
- **恢復內建風格** — ↺ Built-in 列出缺失的內建影像或影片風格並將其恢復；Krea 2 風格會自動恢復一次。 *Where:* Settings > Image styles / Video styles。 *Since:* 2.547.0
- **P-H3 Image** — PrunaAI 基於 MiniMax H3 的影像模型：*P-H3 Image* 風格（文生圖，4-8 MP）和 *P-H3 Image Edit*（最多借助 7 張參考圖編輯圖片，被編輯的是 `<image1>`）；它自帶的提示詞擴寫器會把簡短的請求擴寫成完整的提示詞。Settings ▸ Add-ons ▸ P-H3 Image 會下載其 LoRA、文字編碼器、VAE 和擴寫器（約 17 GB），配合影片已在使用的 MiniMax H3 FL2VA transformer。需要帶 P-H3 節點的 ComfyUI（master / nightly，0.44）；MiniMax H3 Community License。 *Where:* Settings ▸ Image ▸ P-H3 Image / P-H3 Image Edit。 *Since:* 2.678.0
- **🎨 為圖片更換風格** — 影像預覽的外觀下拉選單 + 🎨 Change style（2.681.0：所選外觀會保持選取）會使用提示詞的影像風格，把目前顯示的圖片重新生成為 📷 Photoreal、🧸 Pixar、🧊 2.5D、🌸 Anime 或 🖍 Cartoon（編輯模型按指令修改並保留原圖；SDXL / FLUX 風格則對整張圖片進行精修）；開啟 Override style 時，Basic Settings 中的步數、CFG、種子、檢查點（checkpoint）和 LoRA 會一併使用；結果在預覽中開啟；圖片下方的進度列顯示各步驟（2.677.0）；⇆ Before / after 將原圖與結果並排顯示（2.679.0）。（2.685.0：SDXL / Pony / Illustrious 風格用其自己的工作流重新生成，因此 Override 對其生效；進度列會說明 Override 應用了哪些設定）（2.686.0：非編輯模型的風格會先繪製 ✏ 線稿，再通過其模型系列的線稿 ControlNet 從線稿渲染出該外觀） *Where:* 任意影像預覽 ▸ 外觀下拉選單 ▸ 🎨 Change style。 *Since:* 2.676.0

### ControlNet 與面部修復

- **ControlNet** — 先渲染第一張圖片，將其轉換為控制圖（線稿、深度、姿態），再用第二個模型渲染最終圖片。 *Where:* Basic Settings
- **ControlNet 鏈式風格** — 按名稱儲存的兩階段風格。 *Where:* Settings > ControlNet. *Since:* 2.97.0
- **面部修復** — 重新繪製最終圖片中的每一張臉；自 2.593.0 起為附加元件（在 Settings ▸ General 中開啟，其模型會自動下載）。 *Where:* Basic Settings

### 將圖片送入影像編輯器

- **生成的圖片直接放到畫布上** — 影像編輯器開啟時，Generate 生成的每張圖片都會作為新圖層放到最前面的文件中。 *Where:* 提示詞面板. *Since:* 2.431.0
- **由圖片生成 3D 模型** — Gallery 和 Assets 中的每張圖片都可以變成 3D 模型（Hunyuan3D 2.1 或 TRELLIS.2）。 *Where:* 每張圖片上的 3D 按鈕. *Since:* 2.404.0
- **🧊 轉換為 3D（右鍵）** — 右鍵點選 Gallery、Assets 或 References 中的圖片，或影像編輯器的畫布（整張圖片或所選圖層，也可用 Layer ▸ Convert Layer to 3D），選擇 Hunyuan3D 2.1 或 TRELLIS.2 以及模型的去向：影像編輯器（一個可環繞檢視、渲染並據此生成內容的 3D 圖層）、SolidCraft 面板，或僅放入專案的 3D 模型中。 *Where:* 右鍵點選圖片. *Since:* 2.594.0

## 模型、遠端生成和 Pod

所有模型集中在一處；在 RunPod Pod、OpenRouter 和其他線上服務上生成；每項任務使用指定的顯示卡；全部費用一目瞭然；還能訓練你自己的模型。

### 模型和模型管理器

- **可管理數百個模型的模型管理器** — 適應面板大小的分頁、資料夾分頁（SDXL、Pony …）、📌 This project 分頁、可調整大小的卡片、每個模型的資訊頁（含範例圖片和提示詞），每個模型的 Civitai 詳情 + 縮圖 + 範例都儲存在一個共享的 model_info 資料夾中。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 🧩 Models。 *Since:* 2.537.0
- **Civitai 下載到各類型的資料夾** — 任意 Civitai 卡片上的 ⤓ 會下載到你為該類型選定過一次的資料夾（SDXL LoRA、Pony 模型、Wan LoRA …）；Shift+點選可更改；📁 列出這些資料夾（model_folders.json）；🔄 Sync 為電腦上的每個模型取得 Civitai 詳情。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 🧩 Models。 *Since:* 2.538.0
- **模型管理器** — 以卡片形式展示你的模型和 LoRA（縮圖、評分、釋出日期、類型、類別、關鍵詞；懸停時顯示說明卡片），選擇一個模型和若干 LoRA，用它們覆蓋風格，✚ 以某個模型新建風格，✎ 編輯卡片，🔍 在 Civitai 上查詢。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 狀態列中的 🧩 Models. *Since:* 2.518.0
- **Civitai 下載** — 搜尋 civitai.red / civitai.com，並連同卡片直接下載到對應的 ComfyUI 資料夾。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* Model manager 的 Civitai 分頁；金鑰在 Settings ▸ General 中設定. *Since:* 2.518.0
- **Model manager 中的 Civitai 篩選** — 全部 / 檢查點 / LoRA（以及 VAE、Embedding、ControlNet、Upscaler）、模型系列（來自 Civitai 自己的清單，Krea、Flux、Qwen 等系列的全部基礎模型，或只選一個）、排序方式和時間段；更改後立即重新搜尋，篩選條件會被保留。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* Model manager ▸ Civitai。 *Since:* 2.766.1
- **Model manager：Local、RunPod、OpenRouter + ☁ OpenRouter 分頁** — Models / LoRAs 分頁把本機檔案、pod 上的檔案和你的 OpenRouter 模型一起列出並加標籤；用 ☐ Local ☐ RunPod ☐ OpenRouter ☐ All 篩選；🗑 刪除本機檔案，或把 pod 檔案 / OpenRouter 模型從清單中移除；☁ OpenRouter 分頁按類型和系列列出 OpenRouter 的模型，帶 Free / Paid 和排序，＋ 把模型連同端點加入你的模型。*Where:* 🧩 Model manager. *Since:* 2.790.0
- **你的 OpenRouter 模型顯示為綠、橙、紅** — OpenRouter 對話方塊已移除：🧩 Model manager ▸ ☁ OpenRouter 管理你的清單（🖥 GPU 的按鈕會開啟它）；你的模型在該分頁和 Models 分頁中以深綠（免費）、深橙（付費）或深紅（OpenRouter 已不再列出——保留到你 🗑 為止，不出現在下拉式清單中，渲染被拒絕）的邊框顯示。*Where:* 🧩 Model manager. *Since:* 2.792.0
- **模型管理器的來源；GPU 停靠欄** — 🧩 Model manager ▸ ＋ Add source 可為任何模型 API 建一個分頁：⚙ Settings 中設定 URL、API 金鑰（加密儲存）和格式（OpenAI 相容、Ollama、Anthropic 風格或你自己的範本），✓ Test 列出它的模型並顯示 bitGen 填好的端點；＋ 把模型加入你的模型，你的 LLM / 視覺模型會以 <source>/<model> 出現在提示詞停靠欄的清單中，通過該來源聊天。☁ Remote generation 停靠欄現在叫 🖥 GPU。*Where:* 🧩 Model manager, the prompt docker, 🖥 GPU. *Since:* 2.795.0
- **模型管理器的篩選改為下拉式清單** — 位置（All places / This computer / RunPod / OpenRouter，帶數量 - 之前什麼都篩不掉，已修復）、資料夾、Civitai 的類型、OpenRouter 的類型和價格都改成了下拉式清單；標籤欄的工具改為圖示。*Where:* 🧩 Model manager. *Since:* 2.796.0
- **模型管理器：你的檔案、縮圖、後設資料** — 模型的圖片 / 影片 / 聲音及其提示詞 + 種子 / cfg / 步數（從檔案或渲染記錄中讀取），點選開啟檢視器，✎→ 傳送到提示詞，🖼 設為縮圖。 *Where:* 🧩 Model manager ▸ ⓘ ▸ Your pictures, videos and sounds；✎ Edit ▸ Thumbnail。 *Since:* 2.575.0
- **模型管理器：半星評分、模型類型、NSFW** — 以半星為單位的五星評分編輯器、模型類型（檢查點（checkpoint）、LoRA …）以及 NSFW 標記；篩選欄可按這兩項篩選。 *Where:* 🧩 Model manager ▸ ✎ Edit；篩選欄。 *Since:* 2.575.0
- **狀態列中的 Civitai 同步** — 同步時顯示 🔄 Civitai n/total，完成時顯示 ✓ synced 及各項計數。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Since:* 2.575.0
- **按 SHA-256 進行 Civitai 同步** — 按名稱找不到的模型會按檔案內容查詢；狀態列顯示讀取進度 n%。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 🧩 Model manager ▸ 🔄 Sync。 *Since:* 2.576.0
- **從磁碟刪除模型** — 刪除該檔案、其旁邊的相關檔案以及它的 model_info 頁面，刪除前會彈出確認，列出這些檔案及使用該模型的風格。 *Where:* 🧩 Model manager ▸ 卡片上的 🗑 / ⓘ ▸ 🗑 Delete。 *Since:* 2.579.0
- **Civitai 影片和動態圖片** — 🔄 Sync / ⤓ Civitai info 也會儲存模型的影片和 GIF 範例；影片縮圖在卡片及其 ⓘ 頁面上播放，檢視器也可播放；影片可用作卡片的縮圖。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 🧩 Model manager。 *Since:* 2.581.0

### 遠端生成和 OpenRouter

- **遠端 GPU** — 使用另一臺機器上的 ComfyUI、RunPod pod（列出 / 啟動 / 停止，以及其代理）或 SSH 隧道；✓ Test；Use it / Use this computer。 *Where:* Settings ▸ Remote generation. *Since:* 2.520.0
- **☁ RunPod Serverless 算圖** — 所有算圖都傳送到 RunPod Serverless 端點（RunPod 的 ComfyUI 工作器，模型在網路磁碟區上），只在工作器執行時計費；圖片、影片和歌曲都會傳回；✓ 測試顯示工作器和任務。 *Where:* 設定 ▸ 遠端 GPU ▸ RunPod Serverless。 *Since:* 2.743.0
- **☁ RunPod Serverless 只顯示能算圖的風格** — 用 RunPod Serverless 端點算圖時，圖片、影片和音樂的風格清單會隱藏它無法算圖的風格（逐個節點對照端點映像檔裡的 ComfyUI）；可以設定更新的 ComfyUI 或額外的節點包。 *Where:* 風格清單；設定 ▸ 遠端 GPU ▸ RunPod Serverless。 *Since:* 2.744.0
- **🖥 基本設定 ▸ GPU：遠端、本機或兩者** — 所有任務在遠端 GPU 上、全部在這裡，或「兩者」：勾選的 LLM、視覺 LLM、圖片和影片 + 歌曲傳送到遠端 GPU；LLM 在 RunPod vLLM 端點上執行（設定 ▸ 遠端 GPU ▸ LLM on RunPod）。 *Where:* 基本設定 ▸ GPU。 *Since:* 2.745.0
- **🏷 遠端風格** — 每個圖片、影片和音樂風格在這台電腦或遠端 GPU 上執行（執行於，可選為風格指定自己的 RunPod 端點；遠端風格的名稱以 R_ 開頭）；基本設定 ▸ GPU 為本機時列出這台電腦的風格，遠端時列出 R_ 風格，兩者時列出全部 - 選兩者時由風格決定在哪裡算圖。 *Where:* 設定 ▸ 圖片 / 影片 / 音訊 ▸ 音樂風格 ▸ 執行於；基本設定 ▸ GPU。 *Since:* 2.746.0
- **🖥 GPU 預設為本機；更新檢查很快** — 基本設定 ▸ GPU 從本機開始，位於基本設定第一項並收合（標題顯示選擇）；更新檢查只向 GitHub 詢問最新提交，任何網路都能幾秒完成，立即更新 在背景下載。 *Where:* 基本設定 ▸ GPU；設定 ▸ 一般 ▸ 更新。 *Since:* 2.747.0
- **☁ 為 RunPod 準備的現成遠端風格** — R_SDXL（+ img2img）、R_FLUX.1 schnell / dev / dev fp8、R_SD3 Medium 和 R_Z-Image Turbo，各自對應 RunPod 的一個標準 worker-comfyui 映像（無需上傳）；工作室向 RunPod 詢問端點的鏡像並只列出適合的風格；記錄說明任務在哪裡算圖以及在那裡的大致費用。 *Where:* 基本設定 ▸ GPU 遠端 / 兩者；設定 ▸ 遠端 GPU ▸ RunPod Serverless ▸ 端點的鏡像。 *Since:* 2.749.0
- **🧠 OpenRouter 上的 LLM（免費模型）+「遠端生成」** — 劇本寫作、提示詞輔助和圖片描述可以在 OpenRouter 上執行：一個 API 金鑰（加密儲存）、免費模型（或顯示每百萬 token 價格的付費模型）、用於圖片的視覺模型、✓ Test；不需要遠端 GPU - 圖片、影片和歌曲仍在這裡渲染。設定中的 Remote GPU 分頁現在叫 Remote generation（遠端生成）。 *Where:* Settings ▸ Remote generation ▸ 🧠 LLM ▸ OpenRouter；Basic Settings ▸ GPU 選 Both 並勾選 LLM / Vision LLM。 *Since:* 2.753.0
- **☁ 使用遠端生成 + 遠端生成停靠窗 + Pod 捷徑** — 一個核取方塊開啟或關閉遠端生成（關閉：一切在這裡執行，基本設定 ▸ GPU 隱藏）；從 基本設定 ▸ GPU（而不是狀態列）開啟的浮動停靠窗顯示任務在哪裡執行、你的 RunPod Pod（開始 / 停止 / 使用）以及 Pod 捷徑：用連結新增的 RunPod 範本，部署 ↗ 會開啟已選好該範本的 RunPod。 *注意：* 自 2.780.0 起不再有模板瀏覽器——Pod 都是 bitGen Pod，用 bitGen 選定的模板建立。 *Where:* Settings ▸ Remote generation ▸ Use remote generation；Basic Settings ▸ GPU ▸ 🖥 GPU docker。 *Since:* 2.754.0
- **🔑 設定 ▸ API：線上服務作為 API_ 風格 + LLM** — 新增 OpenRouter、fal.ai、Replicate、OpenAI、Google Gemini、Claude 或 RunningHub 的 API 金鑰（根據金鑰識別服務），起個名字並勾選「使用」：它的 API_ 風格（服務能生成的圖片、影片、歌曲）會出現在風格清單中，並在服務端生成，這臺電腦不需要顯示卡或 ComfyUI；每個風格的模型都可以修改（RunningHub 為工作流 ID），✓ Test 檢查金鑰，「用作 LLM」把提示詞 LLM、字幕和分鏡清單傳送到該服務（Claude 只用作 LLM）；金鑰加密儲存。 *Where:* Settings ▸ API；風格的 Runs on ▸ API。 *Since:* 2.757.0
- **本地 / 遠端切換整個應用** — 在基本設定中選擇本地：清單和資料夾篩選顯示本機的模型資料夾，ComfyUI 未執行時會啟動；選擇遠端（Pod）：停止 bitGen 在本機啟動的 ComfyUI，列出遠端模型，資料夾篩選改為顯示它們的模型系列（Krea、Flux、Pony 等）以供篩選。 *Where:* 基本設定 ▸ GPU；模型下拉框；Model manager。 *Since:* 2.766.2
- **遠端模式下的 LLM、Vision LLM 和影片風格** — LLM 和 Vision LLM 各自可在本地、OpenRouter（在基本設定中即可搜尋並選擇模型；推理開啟，每輪都會傳回 reasoning_details）或 RunPod（你的 Pod 用 llama.cpp 運行同一個 GGUF，首次傳送提示時完成設定）上執行；選擇遠端後，所選影片風格的模型會立即送到其 Pod。 *Where:* 基本設定 ▸ GPU；設定 ▸ Remote generation ▸ OpenRouter。 *Since:* 2.767.0
- **遠端選項移到專用停靠窗，提示停靠窗顯示遠端模型清單** — 基本設定 ▸ GPU 只保留本地 / 遠端 / 兩者；遠端選項（伺服器、Pods、LLM / Vision LLM 的選擇、💲 RunPod）移到 🖥 GPU 停靠窗。遠端模式下，提示停靠窗的 LLM 和 Vision 清單顯示 OpenRouter 的免費模型（預設）、你的 Pod 的 GGUF 或 vLLM 端點的模型；選擇後即儲存，不會在本機載入任何模型。 *Where:* 🖥 GPU 停靠窗；提示停靠窗 ▸ LLM / Vision。 *Since:* 2.768.0
- **LLM 本地 / 遠端，帶搜尋和 ☰ All 的 OpenRouter 清單** — Remote generation 停靠窗的 LLM 和 Vision LLM 只有本地或遠端（遠端為設定中選擇的平臺，預設 OpenRouter）；設定 ▸ OpenRouter 中「顯示免費」「顯示付費」；提示停靠窗的清單每次顯示 10 個並可搜尋，☰ All 開啟所有 OpenRouter 模型，可篩選、排序並檢視詳情，按 Use 即設定。 *Where:* 🖥 GPU 停靠窗；設定 ▸ Remote generation ▸ 🧠 LLM；提示停靠窗。 *Since:* 2.770.0
- **每種類型都可選本地或遠端，並分區顯示** — 遠端生成停靠窗按主題樣式分區：遠端伺服器；生成（影像、影片、音樂）；語言模型（LLM、視覺 LLM）；音訊（語音合成、語音辨識、歌曲分離）——每項在同一欄中選擇本地或遠端，並顯示去向。 *Where:* ☁ 遠端生成停靠窗。 *Since:* 2.776.0
- **浮動停靠窗置前；每種類型 Local 或 Remote；RunPod 的選擇移到設定** — 變為浮動的停靠窗會立即置於其他停靠窗之前（包括 ▣ 停靠窗）；🖥 GPU 停靠窗中 Image / Video / Music 的 Local / Remote 決定該類型的模式（全部 Local = 本機模式；混合 = 保留本機的 ComfyUI 並列出兩種模型列表）；RunPod ▸ Pods / Serverless 移到 Settings ▸ Remote generation；Pod 的 ComfyUI 也把文字編碼器和 VAE 留在顯示卡上（--highvram）。 *Where:* 停靠窗、🖥 GPU、Settings ▸ Remote generation。 *Since:* 2.782.1
- **System 停靠窗;狀態列上的 Remote 和 Pods;全部本地 / 全部遠端 / Both** — 左側停靠窗改名為 System;全部在 Pod 上執行時圖表顯示 Pod 的資料,一部分在本機、一部分在 Pod 上時本機的圖表保持不變,Pod 的資料在下方的 ☁ 框中;Basic Settings ▸ GPU 已移除 - 全部本地 / 全部遠端 / Both 位於 🖥 GPU 停靠窗最上方(某一行改回 Local 時全部遠端會切換為 Both);狀態列上的 Remote 開啟該停靠窗,Pods 開啟 PODS,且只在有工作遠端執行時顯示。 *Where:* System 停靠窗、狀態列、🖥 GPU。 *Since:* 2.783.0
- **Runs on:每種類型一個下拉框** — 🖥 GPU 停靠窗最上方有 Image、Video、Music、Text to speech、Speech to text、Song separation、LLM 和 Vision LLM 的下拉框:Local、RunPod(你的 Pod)、OpenRouter(目前僅 LLM)、LAN 和 Team(可用前顯示為灰色);全部設定可一次更改所有行;單選按鈕已移除;只有某行為 RunPod 時狀態列才顯示 Pods。 *Where:* 🖥 GPU、狀態列。 *Since:* 2.785.0
- **OpenRouter models;在 OpenRouter 上產生圖片和影片** — 🖥 GPU ▸ OpenRouter models… 依系列列出 OpenRouter 的圖片、影片、LLM 和 Vision LLM 模型及價格(免費或付費);按兩下即可加入你的清單(🗑 移除);你的模型以 openrouter/<model> 出現在 Basic Settings 的 Model 清單和提示詞停靠窗的 LLM / Vision 清單中(其他項目保留);Use model + openrouter/ 模型,或 Runs on ▸ Image / Video = OpenRouter,會在顯示價格的對話框之後在 OpenRouter 上產生圖片或影片;💲 Costs 會統計它們;OpenRouter 不再列出的模型會離開你的清單。 *Where:* 🖥 GPU、Basic Settings、提示詞停靠窗。 *Since:* 2.786.0
- **團隊 ▸ 渲染農場** — 基於 NAS 資料夾的團隊：負責人審批成員，其 bitGen 每天為每位成員簽發一個簽名金鑰；所有人開啟相同的專案；PC 的所有者可允許成員在該 PC 上渲染（不限時段或指定起止時間），且僅在該 PC 執行 bitGen 並開啟共享時有效；🖥 Render on: This PC / 某位成員的 PC / ⚡ Spread，並顯示團隊的渲染任務和進度。需處於同一網路或使用 Tailscale。2.589.0：改為可選的附加元件（單獨的 zip——可能會觸發防毒軟體）。 *Where:* Settings ▸ Add-ons ▸ Team render farm，然後 Settings ▸ Team；狀態列的 🖥 狀態標籤。 *Since:* 2.583.0

### RunPod 的 Pod

- **🖥 PODS 停靠窗 + RunPod 的 Serverless 或 Pod** — 基本設定 ▸ GPU 選擇遠端伺服器（RunPod 或 OpenRouter），RunPod 再選 Serverless 或 Pod；選擇 Pod 時，PODS 停靠窗列出 RunPod 的公開範本（官方 / 已驗證 / Community、僅 ComfyUI、搜尋），建立 Pod（帶 RunPod 即時價格的 GPU、Secure / Community 雲、磁碟大小、每小時估算），並可開始、停止、使用或終止你的 Pod（🅱 = bitGen 的）。 *注意：* 自 2.780.0 起不再有模板瀏覽器——Pod 都是 bitGen Pod，用 bitGen 選定的模板建立。 *Where:* Basic Settings ▸ GPU ▸ Remote servers；Basic Settings ▸ GPU ▸ 🖥 PODS。 *Since:* 2.756.0
- **🃏 每個 RunPod 範本都是一張卡片** — PODS 停靠窗一次列出 RunPod 的全部公開範本（全部 / 官方 / 已驗證 / 社群，各附數量），每個範本一張卡片（帶首字母的色塊、NVIDIA / AMD / CPU 和 ComfyUI 標記；名稱、映像、分組、磁碟、/workspace 和 Web 連接埠；建立 Pod… 和 ↗ 其頁面），邊輸入邊搜尋（每個詞：名稱、映像、連接埠、種類、分組）和種類篩選；「僅 ComfyUI」一開始是關閉的。*Where:* Basic Settings ▸ GPU ▸ 🖥 PODS。 *注意：* 自 2.780.0 起不再有模板瀏覽器——Pod 都是 bitGen Pod，用 bitGen 選定的模板建立。 *Since:* 2.756.1
- **🧩 P_ Pod 風格 + Pod 載入進度列** — 基本設定 ▸ GPU 為 RunPod ▸ Pods 時只顯示 P_ 風格；在已載入的 Pod 上按 🎨 Styles 會讀取它的 ComfyUI，從模型檔案（bitGen 為 Qwen Image、Z-Image、Krea 2、FLUX、SDXL 準備的工作流，填入 Pod 的檔案）和範本儲存的工作流建立 P_ 風格；Override style 為 P_ 風格提供步數、種子、CFG、尺寸和長寬比（從不提供檢查點或 LoRA）；啟動中的 Pod 用進度列顯示階段，以及相對上次載入時間的已用時間；你的 Pod 和 Pod 快捷方式（範本卡片上的 ☆、★ Shortcuts - 連結自動填入）在 PODS 停靠窗中。 *注意：* 自 2.780.0 起不再有模板瀏覽器——Pod 都是 bitGen Pod，用 bitGen 選定的模板建立。 *Where:* Basic Settings ▸ GPU ▸ 🖥 PODS ▸ My pods ▸ 🎨 Styles；風格的 Runs on ▸ RunPod pod。 *Since:* 2.758.0
- **⬇ 把模型下載到 Pod + 為風格選 Pod** — PODS 停靠窗的 For … 把適合某個 bitGen 風格的範本排在前面（✓ fits），這樣建立的 Pod 載入後會自動得到該風格的 P_ 風格；⬇ Models 把風格的檔案（或 bitGen 下載清單中的單個檔案）下載到 Pod 的 ComfyUI，每個檔案一條進度列，通過 Pod 的 Jupyter（bitGen 建立的 Pod 使用 bitGen 自己的密碼，或貼上密碼）或 ComfyUI-Manager（只限其清單）；也可以從連結（Civitai、Hugging Face、任何網址）或這臺電腦的磁碟放入單個檔案。 *注意：* 自 2.780.0 起不再有模板瀏覽器——Pod 都是 bitGen Pod，用 bitGen 選定的模板建立。 *Where:* Basic Settings ▸ GPU ▸ 🖥 PODS ▸ For …；My pods ▸ ⬇ Models。 *Since:* 2.759.0
- **🎵 Audio 停靠欄 + 以你的貨幣顯示價格 + 🖥 My pods** — Music、SFX 和 Edit Booth 是同一個 Audio 停靠欄的分頁（Stems 到 2.966.0 為止）（狀態列上一個按鈕；螢幕上一次只有一個分頁，上次選的會回來）；設定 ▸ General ▸ Currency 把美元價格（RunPod 的 GPU 和 Pod、OpenRouter 的模型、遠端 GPU）以 AUD、EUR、GBP、CNY、JPY 等顯示，按當天的參考匯率（儲存以便離線使用）或你輸入的匯率，懸停可見美元；PODS 停靠欄的 🖥 My pods 只顯示 Pod，Create pod… 只顯示錶單，新建的 Pod 出現在 My pods 中。 *Where:* 狀態列 ▸ Audio；設定 ▸ General ▸ Currency；Basic Settings ▸ GPU ▸ 🖥 PODS ▸ 🖥 My pods。 *Since:* 2.760.0
- **🖥 作為條目的 Pod + 它們的費用 + 重新建立 Pod** — My pods 中的每個 Pod 都是一個條目（點名字展開）：Video、LLM、vLLM、Image、Image edit 勾選項，💾 Save（有更改才可用）為勾選的類型建立 Pod 的 P_ 風格，並讓 LLM / 描述圖片的 LLM 使用 Pod 自己的 OpenAI 相容伺服器；在其 checkpoints / loras 中 📁 New folder，從這臺電腦 ➕ Checkpoint 和 ➕ LoRA；Basic Settings ▸ GPU 每分鐘顯示 Pod 的費用（目前執行、RunPod 今天和本月的帳單），📊 Usage 按天記錄；P_ 風格儲存其 Pod 的配方（範本、GPU、大小、檔案）——用它渲染時會啟動已停止的 Pod 或建立新 Pod 並把檔案放回（從這臺電腦，否則從連結）。 *Where:* Basic Settings ▸ GPU ▸ 🖥 PODS ▸ 🖥 My pods；Basic Settings ▸ GPU（💲）。 *Since:* 2.761.0
- **🧩 每個 Pod 一個檢查點——Pod 就成為這個風格** — Pod 的 Checkpoint 和 LoRAs 使用 Basic Settings 的 Override 下拉框（這臺電腦的 ComfyUI 模型）；💾 Save 用 bitGen 為該模型系列準備的工作流（Krea 用 Krea 工作流）建立 P_<Pod>，Pod 上已有就直接選用，否則在後臺傳送一次到相同的子資料夾；Override style 開啟且選取 P_ 風格時，Basic Settings 的檢查點會在渲染前傳送到 Pod 並在那裡使用。 *Where:* Basic Settings ▸ GPU ▸ 🖥 PODS ▸ 🖥 My pods ▸ 某個 Pod；Basic Settings ▸ Override style ▸ Checkpoint。 *Since:* 2.762.0
- **🧩 你的風格在你的 Pod 上** — 不再生成 P_ 副本：在 RunPod Pods 上顯示你自己的風格，每個都在一個 Pod 上渲染 - 先是風格自己的 Pod（Pod 的 Styles：Generate 模式風格的下拉式清單，或 All），再是為該類型勾選的 Pod（Image、Image edit、Video - 每種類型一個 Pod，或全部放在一個 Pod 上），再是正在使用的 Pod；💾 Save 在 Pod 上把它們準備好（目錄中的檔案由 Pod 自己下載，其餘從這臺電腦傳送，缺少的節點包通過它的 Jupyter 安裝並重新啟動 ComfyUI）；沒有 Pod 的風格在渲染前詢問：用 RunPod 的 ComfyUI CUDA 13 範本建立 Pod（Secure / Community、⭐ 顯示記憶體足夠的最便宜 GPU、每小時價格、磁碟），或使用你的某個 Pod - 然後建立關聯；已停止的 Pod 會被啟動，已不存在的會重新建立。 *Where:* Basic Settings ▸ GPU ▸ 🖥 PODS ▸ 🖥 My pods ▸ Pod ▸ Styles；按 Generate 時的詢問框。 *Since:* 2.763.0
- **🖥 你的自訂節點上 Pod + Pod 在做什麼** — bitGen 為風格建立的 Pod 會裝上這臺電腦 ComfyUI 的所有自訂節點包（git 包在 Pod 上按相同版本 clone，其餘的以及私有的打成 zip 上傳；.disabled 的和 Pod 上已有的保持不動），然後重新啟動它的 ComfyUI（ComfyUI-Manager，否則重新啟動 Pod）；⬆ My custom nodes 可對任何 Pod 這樣做；風格缺少的節點來自這臺電腦 ComfyUI 指出的節點包；狀態列上方的一行顯示等待中的渲染的 Pod 在做什麼，無法使用的 Pod 會帶著原因停止渲染；在 Both 下有 Pod（自己的或其類型的）的風格會送到那個 Pod。 *Where:* 🖥 PODS ▸ 🖥 My pods ▸ Pod ▸ ⬆ My custom nodes；渲染等待時的狀態列上方。 *Since:* 2.763.1
- **🖥 Pod 渲染不用這臺電腦的 ComfyUI** — 送到 RunPod Pod 的渲染會立即傳送：不啟動這臺電腦的 ComfyUI，也不拿風格去對照它的模型清單或下拉式清單（檔案會放到 Pod 上）；失敗的渲染的原因（[pod] / [gpu] / 錯誤行）會在日誌的「that one failed」之後顯示。 *Where:* Pod 模式下的 Generate；日誌。 *Since:* 2.763.2
- **🖥 沒有 Pod 的風格開啟 PODS 停靠窗** — 用沒有 Pod 的風格按 Generate 會開啟 PODS 停靠窗：橫幅說明等待中的渲染，建立表單已在 RunPod 的 ComfyUI CUDA 13 範本上開啟，風格、其類型、bitGen 推薦的 GPU、GPU 數量和磁碟都已填好（都可以改）；你的 Pod 上有 ▶ Use for <风格>；Cancel the render；Start / Stop / Terminate 照舊。Pod 渲染現在能到達 Pod（worker 向 RunPod 代理報出自己的名字 - 不再 403；https 上也有即時步數）；風格在 Pod 上的下載會等到完成，仍缺少的檔案會帶著名字停止渲染。 *Where:* 🖥 PODS（按 Generate 時自動開啟）。 *Since:* 2.763.3
- **🖥 PODS 停靠窗：Pod 的資料 + 建立前的全部細節** — 每個執行中的 Pod 在名字旁顯示 GPU 負載和 GPU 顯示記憶體的條，開啟後顯示 GPU、顯示記憶體、RAM、CPU 和兩個磁碟（每幾秒更新，來自 Pod 的 Jupyter 或 ComfyUI）；建立表單列出 Pod 的全部內容（範本和鏡像、GPU、價格、雲、磁碟、CUDA 13 主機、埠、風格、會放上去的東西），並跟隨表單變化；停靠窗的風格下拉式清單從提示詞停靠窗的風格開始；RunPod 上已不存在的 Pod 不會自己重建 - 停靠窗會開啟，按舊 Pod 的方式填好；從這臺電腦傳送的檔案不再因 HTTP 400 失敗（不再用隱藏的分段檔名）。 *Where:* 🖥 PODS ▸ 🖥 My pods；Create pod…。 *Since:* 2.763.4
- **📦 Pod 預設 + 一個 Pod 上的多個風格** — Pod 的範本、GPU、GPU 數量、雲、磁碟、類型和風格儲存為 runpod/pods/presets/<名称>.pod；每個預設是一個條目，帶 ▶（已終止的 Pod 會連同所有風格的檔案和你的自訂節點重新建立；GPU 沒有空閒時可選顯示記憶體相同或更多的 GPU）、⏹、🗑（終止 Pod，預設保留）和 ✕（刪除預設）；所有細節都可編輯，可新增 / 移除風格；載入步驟、每小時費用、已用時數和總費用；用沒有 Pod 的風格點 Generate 會開啟一個框，列出你的 Pod 和預設，帶 ＋ <风格>、Create pod… 和 Cancel render；為風格建立的 Pod 會自動儲存為預設，任何 Pod 都可 💾 Save as preset。 *Where:* 🖥 PODS ▸ 📦 Presets；Pod 模式下的 Generate。 *Since:* 2.764.0
- **Basic Settings ▸ GPU 選 Local 時不顯示遠端內容** — 選 Local 時只顯示 Local · Remote · Both 和「Every job runs on this computer.」：Remote servers / RunPod 選項、🖥 GPU docker、🖥 PODS、💲 RunPod 和 ⚙ Settings ▸ Remote generation 都會隱藏，這些停靠窗也會關閉；尚未設定任何遠端時選 Remote 或 Both 會等待並顯示這些選項，直到有可渲染的地方；等待 Pod 的渲染會在 Queue 裡顯示 Pod 正在做什麼（而不是「waiting for the GPU」），傳送到 Pod 的模型會顯示已傳送的 GB、百分比、速度和剩餘時間。 *Where:* Basic Settings ▸ GPU；Queue。 *Since:* 2.764.1
- **Pod 上只放工作流用到的自訂節點** — Pod 只會得到其風格的工作流用到、而 Pod 上沒有的自訂節點包（從這臺電腦的 ComfyUI 查詢，按相同版本 clone 或上傳）- 為風格建立的 Pod、預設的 ▶ 以及加到 Pod 上的風格都是如此；任何 Pod 都可用 ⬆ Nodes its styles need；日誌會說明每一步（小包顯示 KB、解包、安裝第 n / m 個），Pod 3 分鐘無法彙報時會帶著原因結束這一步。 *Where:* 🖥 PODS ▸ My pods；Presets；Pod 模式下的 Generate。 *Since:* 2.764.2
- **風格的自訂節點來自它們的 git 地址** — 風格需要的節點包會在 Pod 上 clone（用 git 安裝的按相同提交；其他的從 bitGen 的節點清單、pyproject.toml、ComfyUI-Manager 的清單或 Comfy Registry 查詢，並按其版本標籤 clone；位於更大倉庫裡的包會連結進來）；只有沒有地址或 Pod 無法 clone 的包（私有）才會從你的電腦上傳，日誌會說明原因。 *Where:* Pod 模式 - Generate、預設、⬆ Nodes its styles need。 *Since:* 2.764.3
- **Pod 下載能完成，受限模型會提示** — Pod 上的下載和節點安裝作為獨立任務執行，不再停在 0%；下載 Hugging Face 檔案前，bitGen 會檢查它是否受限或已不存在，並說明是哪個檔案以及該怎麼做（接受其許可並新增你的 Hugging Face 權杖）；3 分鐘沒有資料的下載或被 Pod 停止的任務也會提示。 *Where:* PODS ▸ ⬇ Models；渲染的 Pod 備註；日誌。 *Since:* 2.764.6
- **把你的檢查點和 LoRA 從 Civitai 下載到 Pod** — Pod 需要的本機模型會先在 Civitai 上查詢（按其卡片中的版本，否則按唯讀取一次的 SHA-256），然後由 Pod 用你的 API 金鑰從 civitai.com 或 civitai.red 下載完全相同的檔案，代替緩慢的上傳；只有在 Civitai 上沒有或被拒絕時才從本機發送，並說明原因。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* PODS（風格的模型、Override 風格的檢查點、預設）；渲染的 Pod 備註；設定 ▸ General ▸ Civitai。 *Since:* 2.765.0
- **遠端模型、勾選的 Pod 和每次傳輸的進度列** — runpod/pods/remote_models.json 記錄你的 Pod 使用的模型及各自的下載連結；在遠端模式下，Model manager 和基本設定的 Override 下拉框列出這些模型，而不是本機的模型；勾選 Pod（每個名稱左側的核取方塊，可多選），⇪ 會把模型傳送到所有勾選的 Pod；沒有連結的模型只上傳一次到你的私有 Hugging Face 倉庫（Civitai 上有則用其連結，否則直接傳送到 Pod）；每次傳輸都有自己的進度列。 *Where:* PODS ▸ My pods；Model manager（遠端模式）；基本設定 ▸ Override。 *Since:* 2.766.0
- **Pod：檔案放在 ComfyUI 能看到的位置，舊版 ComfyUI 會被更新** — 檔案會放到 Pod 的 ComfyUI 讀取的資料夾（包括範本自己的模型資料夾，放錯位置的副本會被移動），缺少新版 ComfyUI 內建節點的 Pod 會在渲染前更新 ComfyUI（git pull、requirements、重新啟動）。 *Where:* 渲染的 Pod 備註；PODS。 *Since:* 2.766.3
- **新 Pod 的 ComfyUI 自動更新，查詢缺失的檔案** — bitGen 建立的 Pod 在首次載入時會自動更新一次 ComfyUI（渲染會等待它；已是最新的 ComfyUI 保持執行）；下載後 ComfyUI 仍未列出的檔案會在 Pod 上查詢，並連結到它讀取的資料夾，或說明原因。 *Where:* PODS ▸ My pods；在 Pod 上渲染。 *Since:* 2.769.0
- **bitGen 建立的 Pod 自行完成設定** — bitGen 建立的 Pod 會被記錄為 bitGen 的（Pod 本身也有標記），載入後會更新其 ComfyUI、準備好關聯的風格，如果還沒有正在使用的 Pod，它就成為正在使用的 Pod - 無需按按鈕；⬆ Update ComfyUI 會更新實際正在執行的 ComfyUI。 *Where:* PODS ▸ My pods。 *Since:* 2.769.1
- **「還沒有 Pod」對話方塊只列出現有的 Pod** — 用沒有 Pod 的風格渲染時，只列出 My pods 中的 Pod（執行中或已停止）；已終止的 Pod 和其 Pod 已不存在的預設不再列出。 *Where:* 詢問由哪個 Pod 渲染風格的對話方塊。 *Since:* 2.769.2
- **在空白 pod 上安裝 ComfyUI** — bitGen 為風格建立的 pod 從 RunPod 的 PyTorch 範本開始，由 bitGen 自己安裝 ComfyUI：查找 pod 上有什麼，下載最新的 ComfyUI，為它建立沿用 pod 的 PyTorch 的 Python 環境，安裝其 requirements 和 ComfyUI-Manager，啟動並載入 - 每一步都會顯示；重新啟動後只啟動 ComfyUI。任何不含 ComfyUI 的範本都同樣適用。 *Where:* PODS ▸ Create pod…；詢問由哪個 pod 算圖風格的對話框。 *Since:* 2.772.0
- **pod 正在做什麼，顯示在 pod 上** — 每個 pod 名稱下方顯示現在正在做什麼，帶有動詞（Downloading、Installing、Loading、Finding、Sending、Starting、Updating …）和到目前為止的時間；已完成的工作放在下拉清單中（✓ 完成、– 已存在、✗ 失敗），pod 保持精簡；沒有工作執行時顯示 ✓ Done 或附原因的 ✗ Stopped。 *Where:* PODS ▸ My pods。 *Since:* 2.772.0
- **左側停靠視窗顯示 pod 的統計** — 遠端模式下 System 統計顯示使用中的 pod：CPU 負載、記憶體、每個 GPU 的負載、溫度和顯示記憶體，以及磁碟；⚡ since start 仍是本機的。 *Where:* 左側停靠視窗的 System。 *Since:* 2.773.0
- **pod 上只放目前模式的風格** — 圖像模式下只上傳和檢查圖像風格，Video 模式下只處理影片風格；其他風格等到切換到它們的模式。 *Where:* 提示詞停靠視窗的 Generate 模式；PODS ▸ My pods。 *Since:* 2.773.0
- **在 Pod 上失敗的渲染會重新執行** — 因 Pod 無法使用而停下的渲染（設定中斷、檔案還沒到、缺少節點）會在該 Pod 就緒時自動重新執行：設定完成、ComfyUI 安裝或更新完畢，或你傳送的檔案到達。最多 3 次，從佇列中清除後就不再執行。 *Where:* 佇列（「Pod 就緒後會重新執行」）。 *Since:* 2.774.0
- **在 Pod 上進行語音合成、語音辨識和歌曲分離** — 建立 Pod 時（或在 My pods 的 Pod 上）勾選 Audio，遠端模式下語音、複製的聲音、轉錄和分軌都會在 Pod 上執行；引擎只在 Pod 上安裝一次，聲音片段只在使用時傳送並保留在那裡；結果回到專案中。 *Where:* PODS ▸ Create pod… ▸ Audio；My pods ▸ 🔊 Audio。 *Since:* 2.775.0
- **Pod 檔案重試** — 沒能放到 RunPod Pod 上的檔案（上傳、Pod 的下載失敗或哪裡都找不到）會彈出一個框，說明失敗方式和原因：↻ 重試 或 暫不；Pod 需要的檔案也會按名稱在 Civitai 上查詢，並由 Pod 下載。 *注意：* Civitai 自 2026 年 3 月 16 日起封鎖澳洲使用者，因此在澳洲無法使用其中的 Civitai 部分。 *Where:* 遠端生成（Pod）。 *Since:* 2.778.0
- **Pod 無法建立的原因** — RunPod 不建立 Pod 時，用對話方塊說明原因：GPU 被佔用就直說、該怎麼做、RunPod 自己的原話和 HTTP 狀態，以及請求的內容（模板、GPU、雲、主機、磁碟）；可 📋 複製。RunPod 自己的模板（如 PyTorch）不再被“先選擇模板”拒絕。 *Where:* PODS ▸ Create pod、📦 Presets ▸ ▶、詢問 Pod 的框。 *Since:* 2.779.0
- **Pod 都是 bitGen Pod** — PODS 停靠窗不再有模板瀏覽器：🖥 My pods（bitGen 的 Pod；RunPod 賬戶裡的其他 Pod 合成一行並顯示費用，可 ⏹ 停止）、📦 Presets 和 ＋ Create pod——選 GPU、雲、磁碟、風格和音訊，用 bitGen 選定的模板（RunPod 的 PyTorch 模板；bitGen 在上面安裝 ComfyUI、自定義節點和檔案）建立。 *Where:* PODS。 *Since:* 2.780.0
- **取樣器列表；始終起不來的新 Pod 會重建** — 基本設定的模型下拉框上方有取樣器 / 排程器列表（你的 ComfyUI 提供的；在 Pod 上則是 Pod 的），開啟「覆蓋風格」時用於風格工作流程中的每個取樣器節點（風格自帶 = 保持工作流程原樣）；新 Pod 首次啟動時若 5 分鐘毫無動靜，會被終止並按同樣設定重建（最多兩次）；Jupyter 仍在啟動的 Pod 會被等待。 *Where:* 基本設定、PODS。 *Since:* 2.781.0
- **Pod 的模型檔案、GPU 顯示記憶體、日誌中的 ComfyUI 用時** — 執行中 Pod 的 📁 Files 按資料夾列出模型檔案及大小和剩餘磁碟，並刪除勾選的檔案（先確認；bitGen 會為該 Pod 忘記它們）；GPU 顯示記憶體：把模型留在顯示卡上（預設——24 GB 以上的顯示卡上不用 Dynamic VRAM 啟動 ComfyUI）或 ComfyUI 的 Dynamic VRAM，⟳ 套用到此 Pod；每次算繪的日誌會顯示 ComfyUI 用時和模型的載入方式。 *Where:* PODS。 *Since:* 2.781.2
- **在 Pod 上 ⟳ 重新啟動 ComfyUI** — PODS ▸ My pods 中執行的 Pod 可以重新啟動其 ComfyUI（按兩次），保留原有命令和 GPU 顯示記憶體方式，並在它再次回應時告知。 *Where:* PODS。 *Since:* 2.781.3
- **在 Pod 上執行來自 Hugging Face 的 LLM；一個 Pod 執行全部** — 使用 RunPod Pod 時，提示詞停靠窗的 LLM / Vision 列表只顯示你的列表；＋ From Hugging Face… 列出儲存庫的 GGUF（分卷的算作一個，含視覺投影器），把選中的傳送到 Pod（llama.cpp 在 Pod 上只編譯一次），並詢問是否以其名稱儲存到你的列表；可在你的某個 Pod 上執行，或為它新建一個 Pod；在共用的 Pod 上，算繪會停止 LLM 並釋放顯示記憶體，下一次聊天會卸載 ComfyUI 的模型並重新載入 LLM；可擴大 Pod 的磁碟區。 *Where:* 提示詞停靠窗、PODS。 *Since:* 2.782.0
- **傳輸到 Pod 時的 ⏹ / ↻** — 每個模型傳輸的進度列（PODS ▸ Transfers）末尾有停止和重新開始圖示：上傳在目前分塊後停止（Pod 上的分塊被刪除），Pod 的下載在目前片段後停止；↻ 從頭重新開始。 *Where:* PODS。 *Since:* 2.782.2
- **Create pod 的 GPU 清單排序:最快 / 最便宜** — PODS ▸ Create pod 的 GPU 清單上方有 GPU 排序(預設最便宜,會記住);每張卡顯示與 RTX 5090 相比的大致速度(bitGen 針對擴散和影片渲染的粗略參考,不是基準測試);換一種排序會選取該順序中第一張有 20 GB 以上的空閒卡。 *Where:* PODS。 *Since:* 2.784.0
- **清單中的 pod 模型;☐ Remote** — 每個 pod 都儲存一份清單（模型、VAE、文字編碼器、LoRA、它的風格），顯示在 PODS ▸ 🗂 Inventory 中；pod 的模型和 LoRA 以 <pod name>/<file> 的形式出現在 Basic Settings 的清單中，選擇其一即在該 pod 上渲染；在 Use model / Use temporary LoRAs 下勾選 ☐ Remote 並選擇 pod，會把本機的模型或 LoRA 傳送到該 pod（在 Civitai / Hugging Face 上找到則由 pod 下載，否則上傳）並在那裡渲染。*Where:* Basic Settings, PODS. *Since:* 2.787.0
- **已終止 pod 的檔案保留為 NO_Pod** — 終止 pod 時會詢問：把它的模型和 LoRA 連同 pod 的建立方式以 NO_Pod (<old name>)/<file> 的形式保留在 Basic Settings 的清單中，還是移除；選擇 NO_Pod 檔案會顯示該建立方式並詢問——Make the pod again 會在下一次渲染時按原樣重新建立並放回其檔案（先線上查詢，否則從本機發送）；絕不會未經詢問就重新建立。*Where:* 🖥 PODS, Basic Settings. *Since:* 2.789.0
- **把 NO_Pod 檔案放到你已有的 Pod 上** — 選擇已終止 Pod 的檔案時，會指出你的哪個 Pod 上已經有它（Start that pod / Use that pod），並列出其他所有 Pod（正在執行的在前），說明每個 Pod 上已有什麼、要傳送什麼（空間不足或模型可能放不進顯示卡時會警告）；只發送 Pod 上沒有的檔案——模型會連同 VAE 和文字編碼器一起轉移——所選項在所有儲存的地方都變成 <pod name>/<file>。*Where:* Basic Settings, 🖥 PODS. *Since:* 2.793.0
- **缺少的模型：下載到本機或傳送到 Pod** — 渲染缺少的模型 / LoRA 按名稱在網路上查詢並下載到本機，或（在 RunPod Pod 上）詢問後 ⬆ Send to <pod>。*Where:* Models not found 對話方塊。*Since:* 2.806.0
- **重新啟動 Pod 上已崩潰的 ComfyUI** — ComfyUI 埠上的網頁不再被當作 ComfyUI；未執行的 ComfyUI 由 bitGen 啟動（不能啟動時說明原因），Pod 上已有的檔案不再顯示傳輸進度列。 *Where:* 在 Pod 上渲染；PODS ▸ Transfers。 *Since:* 2.770.1
- **bitGen Pod 範本: ComfyUI 已經裝在 Pod 上** — 一個 RunPod 範本, 其映像 (ghcr.io/tim-byte-dev/bitgen-pod, 由 GitHub 每週建置) 已包含 ComfyUI、它的 Python 環境、ComfyUI-Manager 以及 bitGen 風格最常用的節點套件: 新 Pod 在第一次啟動時把它複製到自己的磁碟, 幾分鐘即可使用, 而不是 10–15 分鐘; bitGen 會先選它, 再考慮 RunPod 的 PyTorch 範本 (你的 RunPod 帳戶中用此映像建立的範本、公開範本或你設定的 ID), 安裝的每一步都顯示已存在。不用 bitGen 也能使用該範本: ComfyUI 在連接埠 8188 啟動。 *Where:* PODS ▸ Create pod…; 詢問用哪個 Pod 算繪風格的對話框; runpod.io ▸ My Templates (misc/pod-image/README.md)。 *Since:* 2.900.0
- **每個新 Pod 都是 bitGen Pod (約 3 分鐘)** — bitGen 建立的 Pod 直接由 bitGen Pod 映像建立 (已包含 ComfyUI、ComfyUI-Manager 和常用節點套件) - 無需設定範本; 如果你的 RunPod 帳戶裡有 bitGen Pod 範本就用它代替; 沒有範本的預設和重新建立的 Pod 也一樣。 *Where:* PODS ▸ Create pod…; 詢問用哪個 Pod 算繪風格的對話框。 *Since:* 2.901.0

### 顯示卡、能耗和費用

- **電費** — 每 kWh 的電價：每個任務的 ⚡ 卡片、其 [power] 行以及啟動以來的耗電量都會顯示費用。 *Where:* Settings ▸ General. *Since:* 2.518.0
- **每日供電費** — 電費帳單上的固定日費用：任務費用按其執行時長計入相應份額。 *Where:* Settings ▸ General ▸ Energy cost. *Since:* 2.519.0
- **峰谷電價** — 設定峰時電價和峰時時段（星期幾 + 時間，也可跨越午夜）；其餘時間均為谷時；任務分別統計峰時和谷時耗電量。 *Where:* Settings ▸ General ▸ Energy cost. *Since:* 2.520.0
- **用量日誌** — 按天記錄每個任務的耗電量、峰時佔比、費用和所用遠端 GPU；可選時間範圍、顯示合計、匯出 CSV。 *Where:* Settings ▸ General ▸ 📊 Usage…，或點選狀態列中的 ⚡ 數值. *Since:* 2.520.0
- **💲 RunPod 停靠窗 + 你自己的停靠窗裡的停靠窗** — 一個獨立的停靠窗，顯示 RunPod 餘額、目前支出和餘額還能用多久、支出上限、Pod 的費用（正在執行、今天、本月、每個 Pod）以及 RunPod 的 GPU 價格（Secure / Community、顯示記憶體、每小時價格、空閒數量；可搜尋、排序）；Basic Settings 的 💲 費用行移到了這裡；用 ▣ New docker… 建立的停靠窗（浮動的或限定在某個停靠窗內的）可以放入 PODS、💲 RunPod、Basic Settings 等停靠視窗和主停靠窗 - 可以放多個；浮動對話方塊始終在所有停靠窗前面（限定的停靠窗不再蓋住它們）；自訂節點一次打包一個檔案，並在日誌裡顯示進度（不含 venv，權重原樣存放，上限 2 GB）。 *Where:* Basic Settings ▸ GPU 和 🖥 PODS 裡的 💲 RunPod；⊞ Docker configs ▸ ▣ New docker…。 *Since:* 2.763.5
- **💲 Costs 停靠窗** — RunPod 停靠窗變成了 💲 Costs：所有費用在一個列表中 - 這臺電腦的電費和供電費、RunPod（Pod + Serverless）、OpenRouter、Settings ▸ API 的每個服務和遠端 GPU，各佔一行並有合計 - 可選今天、7 天、本月、上月或全部；點擊一行開啟其詳細列表（按天、任務、Pod、模型、呼叫）。 *Where:* 🖥 GPU 停靠窗；PODS；設定 ▸ 一般 ▸ 電費；System stats 的 💲。 *Since:* 2.771.0
- **📊 Statistics** — 一個對話框，顯示每次生成的啟動時間（啟動或準備 Pod、檔案、節點包、更新或重啟 ComfyUI）、生成時間和合計，每次 Pod 準備及其階段，按位置和按模式的平均值，以及 CSV。 *Where:* 💲 Costs ▸ 📊 Statistics；設定 ▸ 一般 ▸ 電費。 *Since:* 2.771.0
- **⏱ 耗時估計** — 在提示詞停靠視窗的 Generate 按鈕底部的一行小字：根據本機同一風格已完成的算圖（📊 Statistics）估計這次算圖需要多久，依所選的尺寸、長度、步數和 CFG 換算（CFG 大於 1 = 兩遍），再加上啟動時間（模型仍在載入中時較短）；有三次算圖後顯示範圍，提示框說明依據；某風格首次算圖前參考同類的其他風格，否則顯示「還沒有時間」。*Where:* 提示詞停靠視窗的 Generate 按鈕（🎬 影片和 🖼 圖片）。*Since:* 2.908.0
- **多塊顯示卡：Local - <card>** — 有兩塊或更多 NVIDIA 顯示卡時，☁ Runs on ▸ Image / Video / Music 可以選擇每塊顯示卡；選取的顯示卡有專屬的 ComfyUI（--cuda-device、獨立埠和日誌），在該類工作第一次渲染時啟動並保持執行——圖片在一塊顯示卡上，影片在另一塊上。*Where:* 🖥 GPU. *Since:* 2.791.0
- **LLM 和語音使用專屬顯示卡；卸載到 CPU / 記憶體** — 有兩塊或更多 NVIDIA 顯示卡時，☁ Runs on ▸ LLM / Vision LLM / Text to speech / Speech to text / Song separation 也提供 Local - <card>；LLM 會把顯示卡空閒顯示記憶體放得下的層都放到顯示卡上（其餘放在記憶體），語音只在那塊顯示卡上執行。Settings ▸ General ☐ Offload to CPU / RAM when a model does not fit（預設開啟）——關閉後全部留在顯示卡上，放不下的 LLM 會被拒絕並說明原因。*Where:* 🖥 GPU, Settings ▸ General. *Since:* 2.794.0

### 訓練和微調

- **LoRA 訓練器** — 使用 ai-toolkit（Ostris）以你的圖片訓練 LoRA：九種基礎模型（Z-Image Turbo、FLUX、Qwen-Image、SDXL、SD 1.5、Chroma、Wan 2.1…）、觸發詞、rank、步數、帶描述文字的資料集（或由助手生成描述）、可編輯的 YAML、即時顯示步數 / loss / 樣圖；訓練好的 LoRA 連同卡片存入 ComfyUI 的 loras/trained；可將任務匯出為 zip。 *Where:* 狀態列的 🎓 LoRA. *Since:* 2.520.0
- **檢查點微調** — 使用 ai-toolkit 訓練影像模型（Lumina 2、Flex.1、FLUX.2 klein、SDXL）的全部權重，通過參數交換降低顯示記憶體佔用；結果合併為 diffusion_models/trained 中的一個 .safetensors 檔案。 *Where:* 🎓 LoRA ▸ Type. *Since:* 2.521.0
- **LLM 微調** — 使用 Unsloth 以你自己的對話訓練助手（Qwen3.5 0.8B-9B、Gemma 4、Qwen3.8 27B；LoRA / QLoRA / 全量）；範例可手動輸入或匯入（JSONL / JSON / CSV）；輸出為 LLM 資料夾中的 .gguf。 *Where:* 🎓 LoRA ▸ Type. *Since:* 2.521.0
- **視覺模型微調** — 以圖片 + 回答訓練視覺模型（Qwen3.5 / Gemma 4 vision）；輸出 .gguf 和 mmproj 到視覺模型資料夾。 *Where:* 🎓 LoRA ▸ Type. *Since:* 2.521.0
- **融合 LoRA** — 將訓練好的 LoRA 合併到其基礎模型中，生成新的檢查點（ComfyUI），任何顯示卡均可。 *Where:* 🎓 LoRA ▸ Run & samples. *Since:* 2.521.0
- **FLUX.2 klein LoRA** — 可將 FLUX.2 klein base 4B 用作 LoRA 的基礎模型。 *Where:* 🎓 LoRA ▸ Base model. *Since:* 2.521.0
- **用你的選擇訓練 LLM** — 🔁 Compare LLMs 的每一輪都會儲存完整的提示詞；🏆 ▸ 🎓 將選取的回覆（範例）以及“選取 vs 未選取”配對傳送到訓練器的 LLM 任務；訓練器從 Examples（SFT）或 Preferences（DPO / ORPO，Beta）中學習，並寫出新的 .gguf。 *Where:* 🏆 ▸ 🎓 Train an LLM on your picks；🎓 LoRA trainer ▸ Job ▸ Learn from、Dataset ▸ 🔁 Preference pairs。 *Since:* 2.585.0
- **🧬 RefMods 庫** — 適用於所有專案的 MiniMax H3 參考 mod，存放在 refmod/<name>/ 中：7 種類型（角色、地點、載具、物體、道具、植物、動物），上傳的媒體自動分類到 images / videos / audio，✨ 使用視覺模型自動生成描述，🧬 Extract（圖片 + 影片幀）-> 生成的 .safetensors 儲存在該資料夾中，在提示詞中寫 @name 即可使用。 *Where:* 🎓 LoRA & fine-tune trainer ▸ 🧬 RefMods。 *Since:* 2.588.0

## 音樂、人聲與聲音

歌曲、分軌、人聲及其中的歌詞。

### 音樂

- **根據歌詞和風格生成歌曲** — 使用 MiniMax Music3 或 YuE2，每按一次最多生成四首歌曲。 *Where:* Music 面板. *Since:* 2.90.0
- **音樂風格** — 可重複使用的描述（曲風、BPM、調性、情緒、嗓音），附帶其工作流和設定。 *Where:* Settings > Music
- **翻唱和樂譜** — 在 Music 面板中製作。 *Where:* Music 面板
- **🎼 五線譜上的樂譜，可存為 PDF** — 把樂譜畫成真正的五線譜（譜號、調號和拍號、音符、符槓、休止符、變音記號、延音線、和弦名稱、歌曲段落），可全尺寸閱讀專案中或這台電腦上的任何 .abc，並儲存為 A4 的 PDF 放進專案的 pdf 資料夾；由 bitGen Studio 自己繪製，不用外部函式庫。 *Where:* Music 面板的 🎼 Sheet Music 分頁。 *Since:* 2.731.0
- **🎨 樂譜的紙張** — 任意紙張顏色、鋪滿整頁的材質（羊皮紙、亞麻、條紋紙、再生紙、水彩紙、畫布、牛皮紙）或專案中/這台電腦上的圖片，平鋪大小和強度，以及墨色（自動：淺色紙用深色，深色紙用淺色）；螢幕上和儲存的 PDF 裡都一樣，也可儲存為白底 PDF 便於列印。 *Where:* Music 面板的 🎼 Sheet Music 分頁 ▸ 🎨 Paper。 *Since:* 2.732.0
- **▶ 播放樂譜** — 播放／暫停、後退一小節、回到開頭、前進一小節、到結尾；正在發聲的音符會亮起，小節會被標出，樂譜自動跟隨，點擊音符即跳到那裡；播放樂譜旁邊的歌曲（帶用於前奏的 Sync），或由瀏覽器演奏寫出的音符。 *Where:* Music 面板的 🎼 Sheet Music 分頁及其 ⛶ Read。 *Since:* 2.733.0
- **🗣 樂譜下方的歌詞** — 勾選後，Song 分頁的歌詞會放在人聲譜表下方，每個音符一個音節並帶連字號，按段落對應（[verse] / [chorus]），重複的副歌再唱一次；編輯時自動重畫；⛶ Read 和 PDF 中也有。 *Where:* Music 面板的 🎼 Sheet Music 分頁 ▸ words。 *Since:* 2.734.0
- **✨ 唱到的歌詞會亮起** — 樂譜播放時，正在唱的音節會和它的音符一起在人聲譜表下方亮起，延音線和連線期間保持亮著，休止符時熄滅；點擊歌詞即從那裡播放；⛶ Read 中也會亮。 *Where:* Music 面板的 🎼 Sheet Music 分頁 ▸ words + ▶。 *Since:* 2.735.0
- **🎼 聲部與混音** — 總譜一個分頁，每個譜表各一個分頁：每種樂器和人聲都有單獨的樂譜（帶聲部名，人聲聲部帶歌詞），可閱讀並存為 PDF；播放時，用音符播放可逐個譜表開關（Shift+點擊 = 只聽這一個），用歌曲播放則在分離後可開關 Vocals / Instruments（✂ Separate vocals）。 *Where:* Music 面板的 🎼 Sheet Music 分頁。 *Since:* 2.737.0
- **🎚 按圖層播放歌曲** — 樂譜播放真正的歌曲（專案中的任何歌曲，自動找到或按樂譜選擇並記住），分成 Vocals、Drums、Bass 和 Other（✂ Split into layers，在這台電腦上用 demucs），每個圖層一條軌道，帶波形、播放位置、開關（Shift+點擊 = 只聽這一個）和點擊播放；沒有歌曲的樂譜用柔和的鋼琴聲播放音符。 *Where:* Music 面板的 🎼 Sheet Music 分頁。 *Since:* 2.738.0
- **✨ Create** — 一鍵把歌曲（專案中的或這台電腦上的）變成四個圖層及其波形、歌詞（Song 分頁的，或從人聲中聽出）以及音符下方帶歌詞的樂譜，並按圖層播放這首歌。 *Where:* Music 面板的 🎼 Sheet Music 分頁 ▸ Song + ✨ Create。 *Since:* 2.739.0
- **⬇ 缺少的元件就地下載** — 尚未安裝的元件（歌曲分離、語音轉文字）會在帶大小說明的 ⬇ Download / Cancel 框中詢問；Download 會帶進度條安裝，工作隨後自動繼續。 *Where:* ✨ Create、✂ Split into layers、Stems 面板的 Separate。 *Since:* 2.740.0
- **🎶 ACE-Step 1.5 歌曲** — 快速的音樂模型（8 步，MIT 授權）：從文字和歌詞生成帶人聲的歌曲，10 秒到 10 分鐘，50 多種語言；風格可設定 BPM、調、每小節拍數和語言，並可使用 LoRA。 *Where:* Music 面板（風格 ACE-Step 1.5）；設定 ▸ 音訊 ▸ 音樂風格。 *Since:* 2.741.0
- **從聊天中創作歌曲** — 聊天會寫出符合所選音樂風格的歌詞，併發送到 Music 面板。 *Where:* 提示詞聊天. *Since:* 2.92.0
- **歌詞檔案** — 每首歌曲的歌詞都以文字檔案形式儲存在專案中。 *Where:* 專案的 lyrics 資料夾

### 分離歌曲

- **拆分歌曲** — 人聲、鼓、貝斯和其他。 *Where:* 🎹 Edit Booth 標籤的 ✂ 分離人聲（兩層——它取代的 Stems 標籤已在 2.966.0 移除）；樂譜的 ✂ 拆分為層（四層）

### 人聲與語音

- **聲音複製** — 從一段短片段或波形選取範圍複製聲音。 *Where:* 設定 > 音訊
- **▶ 在聲音複製的波形中播放** — 播放選取範圍，未選擇時播放整個片段；■ 停止，波形上顯示播放頭，點選一下即可清除選取範圍。 *Where:* Settings > Audio > voice clone. *Since:* 2.601.0
- **文字轉語音** — 用複製的聲音朗讀一句話；可選 OpenAudio 或 OmniVoice（600 多種語言，支援聲音設計）。 *Where:* Settings > Audio. *Since:* 2.102.0
- **Ming-3.0 TTS** — 第二個語音引擎（inclusionAI，0.5B，44.1 kHz）：根據片段及其文字稿複製聲音，也可設計聲音。從 Settings ▸ Add-ons 安裝。 *Where:* Settings > Audio > Speech engine. *Since:* 2.594.0
- **從提示詞生成語音** — 在語音模式下使用 Generate。 *Where:* Generate 下拉式清單
- **語音與對白** — 由 OmniVoice 或 Ming-3.0 TTS 朗讀輸入、貼上或由 LLM 編寫的文字，可以只用一個聲音，也可以是一組角色（按 "Name (emotion): line" 為每位說話者指定聲音和情緒），支援聲音標籤和停頓；儲存為 WAV 或 MP3，放入 Audio 素材。 *Where:* SFX 面板 ▸ 🗣 Speech & dialog。 *Since:* 2.621.0
- **帶情緒的語音** — 中性、開心、悲傷、憤怒、恐懼、厭惡、驚訝：使用 Ming-3.0 TTS 的情緒任務（複製聲音同樣適用）；使用 OmniVoice 時，則通過語速、以該情緒錄製的聲音（"Name.happy"）和聲音標籤來表現。 *Where:* SFX 面板 ▸ 🗣 Speech & dialog。 *Since:* 2.621.0
- **語音檔案中的後設資料** — 標題、日期和時間、描述、文字以及所用的聲音會寫入 WAV（INFO）或 MP3（ID3）。 *Where:* SFX 面板 ▸ 🗣 Read & save。 *Since:* 2.621.0

### 轉錄與歌詞

- **語音轉文字** — 從任意聲音或影片中轉錄語音或提取帶時間軸的歌詞，儲存為 .txt、.srt 和 .lrc。 *Where:* 素材托盤. *Since:* 2.38.0
- **本地轉錄** — faster-whisper 在本機執行，每個檔案只轉錄一次。 *Where:* Settings > Audio
- **Bark 3.0 語音轉文字** — Underdog 的 Bark 3.0（163 MB，僅支援英語），用於普通文字稿、聲音複製文字稿、手機遙控和 🎙 語音聊天；歌詞、字幕及其他需要時間軸的工作仍使用 faster-whisper。從 Settings ▸ Add-ons 安裝。 *Where:* Settings > Audio > Speech-to-text engine. *Since:* 2.594.0

### 卡拉 OK

- **卡拉 OK 疊加層** — 透明的歌詞影片，帶有跳動的小球，以及隨演唱而變色的歌詞行。 *Where:* StoryBoard 的 Karaoke 按鈕. *Since:* 2.373.0
- **任意歌曲的卡拉 OK** — 選擇一個聲音片段或素材，可以是整首歌，也可以是標尺選取範圍。 *Where:* 時間軸的 Karaoke 按鈕. *Since:* 2.380.0
- **卡拉 OK 樣式** — 字型、顏色、描邊、陰影、背景條和小球。 *Where:* StoryBoard 和 Timeline settings
- **編輯歌詞** — 修正語音轉文字聽到的歌詞，或貼上真正的歌詞。 *Where:* Karaoke 面板. *Since:* 2.408.0
- **歌詞與時間** — 每個詞都有開始和結束時間，可播放、可修正；修正內容會為該歌曲保留。 *Where:* Karaoke 面板. *Since:* 2.408.0
- **微調詞語時間** — 將一個詞，或該詞及其後所有詞，以小幅或較大幅度提前或延後。 *Where:* Words and timing. *Since:* 2.433.0
- **標記處的歌詞行** — 正在演唱的行會高亮顯示，正在演唱的詞更亮。 *Where:* Words and timing. *Since:* 2.433.0
- **Karaoke 面板** — 停靠在預覽畫布旁邊，這樣可以一邊播放歌曲一邊修正；可在畫布上顯示修正後的歌詞。 *Where:* 時間軸. *Since:* 2.410.0
- **🎹 Edit Booth 標籤：合成器、MIDI 鍵盤和步進循環器** — Audio 面板的第 4 個標籤 🎹 Edit Booth：我們自己的合成器，帶發光旋鈕面板（兩個帶齊奏的振盪器、副振盪器和噪聲；帶獨立包絡的濾波器；音量包絡；LFO；合唱、延遲和空間；14 個我們自己的音色，💾 儲存你自己的）以及聲音的即時波形。可用螢幕鍵盤、電腦按鍵（Z 行和 Q 行）或任意 MIDI 鍵盤（力度、彎音、調變輪、延音）演奏。下方的循環器：8 行聲音 × 16 步 × 8 個樣式（A-H，⛓ 串聯），重音、搖擺、靜音 / 獨奏，每行的音量、音高和聲像；每行的聲音來自內建鼓組（由 bitGen 產生，不是任何人的錄音）、📂 你自己的取樣（新增檔案，或拖放到某一行）或本專案的 SFX；🎙 Sample it 把音色的一個音變成新取樣。循環可 ⬇ WAV、→ 💥 SFX 或 → 🔊 Sound 素材；⏺ Rec 把演奏存入 SFX。⛶ 鋪滿視窗，Esc 返回。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.953.0
- **🎹 Edit Booth 標籤的操作台：鼓墊、樂譜螢幕和時間軸** — 鍵盤變成了像硬體控制器一樣的操作台（上面沒有任何廠商名稱）：49 個形狀自然的琴鍵、滑輪、16 個鼓墊（鼓墊 1-8 是循環器的各行，9-16 是你自己的聲音；點擊、按鍵或 MIDI 鼓通道演奏；⏺ 把敲擊寫入循環）、邊彈邊寫樂譜的樂譜螢幕（● 錄製、📂 開啟 .abc 樂譜、▶ 試聽、🎓 學習 - 下一個音在五線譜和琴鍵上亮起並等你彈奏）、音色 / 八度按鈕和音量旋鈕。循環器下方是時間軸：來自所有來源（循環、鼓組、你的取樣、專案的 SFX、Sound 素材和分軌、歌曲和相簿音訊、檔案）的聲音按層排列並顯示波形；移動和修剪片段；每層有音量和聲像旋鈕，以及帶開始音量和結束音量的關鍵影格；▶ 播放，⬇ WAV / → SFX / → 🔊 混音匯出。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.954.0
- **🎹 Edit Booth 標籤：把錄音送到時間軸、拖放、可摺疊的部分** — 鍵盤上的 ● 會同時錄下你彈奏的聲音（與樂譜一起），→ 🎞 把它放到新的時間軸層；循環器的 ⏺ Rec 錄製循環和鼓墊，→ 🎞 Timeline 傳送這段錄音；把相簿、素材或參考中的聲音（或檔案）拖到時間軸上 - 會詢問放在這一層還是新的一層；📂 開啟 → 新層；Synth、Keyboard、Looper 和 Timeline 各部分可以像面板一樣摺疊。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.955.0
- **🎹 Edit Booth 標籤：.sfx 檔案 - 停止時儲存錄音、時間軸儲存 / 另存新檔、任意載入** — 鍵盤和循環器的錄音在停止的瞬間儲存（專案中的 _key_ / _loop_ + 隨機名 .sfx，聲音以 WAV 存入 My samples）；時間軸的 💾 儲存第一次詢問名稱（<名稱>.sfx - 整個標籤），之後覆寫該檔案；另存新檔每次都詢問；🗂 載入可在鍵盤、循環器或時間軸開啟任何合成器檔案。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.956.0
- **🎹 Edit Booth 標籤：鋼琴卷簾、片段編輯、復原** — 鍵盤的 ● 錄音可變成時間軸上的音符片段（→ 🎞 ♪）由合成器播放，或用 ＋ ♪ Notes 新建；鋼琴卷簾可繪製、移動、拉長和刪除音符，設定力度並量化到網格；每個片段有增益、淡入 / 淡出把手，可分割（S）或複製（Ctrl+D），重疊的片段會自動交叉淡化；↶ / ↷（Ctrl+Z / Ctrl+Y）復原和重做時間軸、循環、旋鈕和鼓墊。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.957.0
- **🎹 Edit Booth 標籤：混音台、節拍器、標記、分軌** — 🎚 混音台：每層一條通道，含電平表、音量、聲像、三段 EQ、壓縮器和混響傳送，另有主輸出；🕒 節拍器在時間軸播放和錄音時打拍，● / ⏺ 前可預備 1 或 2 小節；時間軸上的 ⚑ 標記（M）可跳轉、重新命名或刪除；⬇ 分軌把每層單獨算繪到 Sound 素材。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.958.0
- **🎹 Edit Booth 標籤：自動化軌道、濾波器、並軌** — 時間軸每層可顯示聲像、濾波器或混響自動化軌道來取代音量關鍵影格：雙擊新增點，拖曳修改，右鍵或 Delete 刪除，混音隨線變化；混音台每條通道新增低通濾波器旋鈕；⤓ 把一層（含效果和自動化）並軌成新層上的一個聲音並將原層靜音。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.959.0
- **🎹 Edit Booth 標籤：多次錄音與拼接（comping）** — ● 錄音在時間軸播放時把鍵盤、循環器和打擊墊或麥克風錄到已預備的層，按取樣精確定位；⟳ 循環（在尺規上 Shift+拖曳設定範圍）反覆播放該範圍，每一遍產生一個錄音條；穿插錄音只保留範圍內的部分；錄音條疊放在層內：拖過某條即採用該段，點一下採用整條，右鍵刪除，▤ 合併為一般片段。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.960.0
- **🎹 Edit Booth 標籤：速度軌** — ♩ 速度可在歌曲中加入速度變化（跳變，或漸變到下一個）：節拍格線、吸附、節拍器、循環的小節、鋼琴捲簾格線和「小節.拍」顯示都隨之變化；雙擊速度條新增變化，拖曳調整 BPM 或位置。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.961.0
- **🎹 Edit Booth 標籤：步進音序器** — ＋ ▦ 步進在任意層上加入步進片段：由列（鼓組音色、你的取樣、音效）和步組成的格線，支援重音、搖擺、8-32 步（8 分到 32 分音符及三連音）；圖案按速度軌的拍子在整個片段中重複。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.962.0
- **🎹 Edit Booth 標籤：層上方的面板** — 左上角始終顯示：所選片段（檔名、增益、淡入淡出），否則為所選層（可重新命名、音量、聲像、濾波器）；層名可在面板或層頭修改。 *Where:* Audio ▸ 🎹 Edit Booth。 *Since:* 2.963.0
- **🎤 Edit Booth 標籤：用我的聲音唱、分離人聲** — 時間軸上方的一排工具把所選層的人聲用你自己的聲音重新唱出來——音高、節奏和情感都不變。可選 Seed-VC 或 SoulX-Singer SVC（用你 15–30 秒的聲音片段：🎙 錄音 或 📂），或透過 Applio 的 RVC（🎓 用你的片段訓練的模型）；可升降調、選品質；整首歌會先被分離。✂ 分離人聲把所選層再分成兩層：人聲和伴奏（原層保留並靜音）。每個引擎都可就地安裝（下載 / 取消對話框），或在 設定 ▸ 附加元件 ▸ 🎤 用我的聲音唱 中安裝。*位置：* 音訊 ▸ 🎹 Edit Booth ▸ 🎤 MY VOICE。*版本：* 2.965.0
- **🎤 Edit Booth 標籤：停止、自動調、混音、監聽自己** — ■ 停止可立即結束正在進行的演唱、分離或 🎓 訓練（引擎的程式及其啟動的一切；停止的訓練在用同一名字再次訓練時，從 Applio 最後一次儲存處繼續）。調 ▸ Auto 讓 Seed-VC 或 SoulX-Singer 把歌曲移到你聲音片段所在的音高。⧉ 混音把你的聲音按你聽到的樣子（音量、效果、自動化線）放回歌曲的伴奏上——合成一個檔案：一個新層、我的取樣，以及專案的聲音素材。🎧 讓你在 🎙 錄製片段時聽到自己（請戴耳機）。*位置：* 音訊 ▸ 🎹 Edit Booth ▸ 🎤 MY VOICE。*版本：* 2.967.0
- **🎹 鍵盤的樂器：像家用電子琴一樣的 70 多種音色** — 琴鍵上方一排 VOICE 按鈕，每個按鈕一個音色庫（鋼琴、馬林巴類、風琴、吉他、貝斯、弦樂、合唱、銅管、簧管、管樂、主奏、鋪底、世界、合成器；再按一次換下一個音色）：平台鋼琴和電鋼琴、大鍵琴、顫音琴、馬林巴、鐘聲、拉桿風琴和教堂管風琴、手風琴、吉他、貝斯、弦樂、豎琴、合唱、銅管、薩克斯風、長笛等。全部由工作站自己產生（擊弦與撥弦模型、FM、拉桿），不用錄音；鋼琴輕彈音色更暗；MIDI 程式變更也能選音色。分頁現名為 🎹 Edit Booth。*位置：* 音訊 ▸ 🎹 Edit Booth - 鍵盤上的 VOICE 一排。*版本：* 2.972.0
- **🎞 Edit Booth 時間軸：▶ 全部或單一圖層、略過遺失的聲音、循環器音量** — ▶ Play 前面有一個下拉選單：All（全部），或 Layer = 只播放你點過的圖層（即使靜音也聽得到；沒有點任何圖層 = 全部）；聲音檔案已遺失的片段不再讓 ▶ 停止——它會被略過、顯示名稱並畫上刪除線；鍵盤和循環器在時間軸下方繼續播放，循環器有自己的 Vol 旋鈕；時間軸取得焦點時按 Space 播放時間軸。*位置：* 音訊 ▸ 🎹 Edit Booth ▸ 🎞 Timeline。*版本：* 2.973.0
- **🧬 在 SFX 分頁複製聲音** — 開啟檔案、錄音或選專案裡的聲音；在波形上拖曳 START 和 END 標記（或拖曳兩者之間的部分、用 ← →、輸入秒數）選出要複製的部分，▶ 播放，✍ 寫出其中的話；🧬 Save voice 儲存後會在 🗣 Speech & dialog 裡被選為聲音來朗讀你的文字——朗讀的檔案現在也會放進圖庫的 Audio 分頁。*位置：* 音訊 ▸ 💥 SFX ▸ 🧬 Clone a voice。*版本：* 2.974.0
- **🎛 Edit Booth：每個部分的高度** — Synth、Keyboard、Looper、Timeline 每個部分下方有一個拖曳條：拖曳（或 ↑ ↓）讓該部分變高或變矮，按兩下恢復原本的高度；儲存在這個瀏覽器裡。*位置：* 音訊 ▸ 🎹 Edit Booth。*版本：* 2.974.0
- **🥁 Edit Booth：Drumify - 把節奏變成帶著你手感的鼓組** — 在步進音序器裡，聽一小節節拍器後敲出節奏（敲擊板、任意鍵、MIDI 鍵盤或鼓墊），或用音符片段、聲音（依低 / 中 / 高分出每一擊）-> 大鼓、小鼓和鈸，並補上鈸、反拍、第 1 拍大鼓和幽靈音；每一擊都保留力度與提前 / 拖後，Feel 決定聽到多少這種時值（0 = 對齊格線）。🎲 換一種、↶ 恢復原樣。這是我們自己寫的規則，不是 AI 模型，任何內容都不會離開你的電腦。*位置：* 音訊 ▸ 🎹 Edit Booth ▸ ▦ Steps ▸ 🥁 Drumify。*版本：* 2.992.0
- **✍ Edit Booth：Continue - 續寫你的音符** — 在音符片段的 🎹 鋼琴卷簾中，✍ Continue 用 Anticipatory Music Transformer（Stanford CRFM，Apache-2.0，在本機執行）以相同風格續寫接下來的 1～8 小節 —— 可選音符的樂器、創造力、單一樂器或更多；🎲 Again 再寫一版，↶ Take back 撤回。Small／Medium／Large 模型（附加元件；Small 也可在 CPU 上執行）。*位置：* 音訊 ▸ 🎹 Edit Booth ▸ 音符片段的 🎹 鋼琴卷簾 ▸ ✍ Continue；Settings ▸ Add-ons ▸ ✍ Continue。*版本：* 3.11.0

## 時間軸

完整的影片編輯器：帶圖層的預覽畫布、編輯工具、調色、聲音、字幕、AI 和 3D。

### 預覽畫布

- **預覽畫布** — 左側為工具列、右側為 Layers 面板的畫布。 *Where:* 時間軸面板. *Since:* 2.377.0
- **拖放新增** — 將影片、圖片或聲音拖放到畫布上；每個都會在位置標記處放到一個新圖層上。 *Where:* 預覽畫布
- **移動工具** — 選擇、移動、拖曳角點縮放、拖曳頂部手柄旋轉；按住 Shift 以 15 度為步進或鎖定單軸。 *Where:* 按鍵 V
- **文字工具** — 點選新增文字圖層，可設定字型、字號、顏色、粗體、斜體、描邊、陰影和對齊方式。 *Where:* 按鍵 T
- **本機的所有字型** — 每個字型清單在 Common 下列出常用字型，在 This computer (N) 下列出所有已安裝字型；僅存在於應用 fonts 資料夾中的字型會從其檔案載入。 *Where:* 影像編輯器和時間軸的字型清單、字幕、卡拉 OK 樣式. *Since:* 2.607.0
- **字型清單中的字型預覽** — 每個字型名稱都用該字型本身顯示（搜尋清單也一樣）；清單收起時，以所選字型顯示其名稱。 *Where:* 每個字型清單. *Since:* 2.608.0
- **右鍵選單中的 Rasterize Text** — 文字圖層（影像編輯器）或時間軸中的文字會變成圖片；復原即可恢復文字。 *Where:* 右鍵點選文字. *Since:* 2.604.0
- **保持對邊不動的斜切** — 側邊手柄以對邊為基準傾斜（Alt：以中心為基準）；文字斜切後仍是文字。 *Where:* 影像編輯器的移動工具，再次點選已選取的圖層可顯示旋轉 / 斜切手柄（2.819.0）. *Since:* 2.604.0
- **💾 以任意格式儲存到 Images** — 可見圖層保留為臨時副本，合併後（JPEG / BMP 以白色為底）按 💾 旁所選的格式儲存到 Images 和 Gallery。 *Where:* 影像編輯器的選單列（Ctrl+S）. *Since:* 2.604.0
- **輸入時自動貼合，點選處即可編輯** — 正在輸入的文字的邊框緊貼字母，並隨每次按鍵擴充功能；指標位於文字上方時顯示文字 I 形游標（其他位置顯示新建文字游標）；點選即可從所點位置的字母之間開始編輯，自動換行的段落文字也一樣。 *Where:* 影像編輯器的 Type 工具（T）. *Since:* 2.602.0
- **抓手與縮放** — 平移、縮放圖片以及使圖片適合視窗。 *Where:* 按鍵 H、Z
- **填充選取範圍** — 畫一個框或繪製遮罩，然後生成與之融合的圖片或影片。 *Where:* 按鍵 M 和 B，以及 Layers 面板中的 Fill. *Since:* 2.380.0
- **帶聲音播放** — 所有圖層連同聲音一起播放；可迴圈播放標尺選取範圍。 *Where:* 畫布下方
- **合成與畫布一致** — 移動、縮放和旋轉後的圖層與文字，會完全按照畫布上顯示的位置合成。 *Where:* Compile
- **懸停高亮** — 使用移動工具時，指標下方的片段以藍色輪廓顯示，選取的片段以橙色顯示。 *Where:* 預覽畫布. *Since:* 2.470.0

### 圖層、片段與位置標記

- **圖層** — V1 作為基礎畫面，另有影片、圖片、聲音、文字、3D 和 Karaoke 圖層。 *Where:* 時間軸
- **圖層顏色** — 每個圖層都有自己的顏色；選取的圖層會顯示輪廓。 *Where:* 時間軸. *Since:* 2.383.0
- **重新命名圖層** — 雙擊名稱、按 F2 或使用 Name 框。 *Where:* Layers 清單和軌道. *Since:* 2.382.1
- **拖曳標記** — 隨意移動；雙擊某個時間即可跳轉到該處並播放。 *Where:* 標尺. *Since:* 2.383.0
- **標尺選取範圍** — 選擇一段，保留或剪掉它，修剪片段的開頭或結尾。 *Where:* 標尺
- **微移片段** — 方向鍵按幀移動片段，按住 Shift 按秒移動。 *Where:* Timeline settings. *Since:* 2.376.0
- **命名的時間軸** — 一個專案可包含多條時間軸；可切換、儲存和另存新檔。 *Where:* 時間軸工具列. *Since:* 2.107.0
- **轉場** — 59 種轉場，在入點和出點處以其形狀繪製。 *Where:* 每個圖層. *Since:* 2.415.0
- **單個圖層上的範圍** — 把位置標記放在起點，在圖層上 Shift+點選終點：即得到該圖層上的範圍；✂ Cut 只從該圖層中刪除整個範圍，↶ / Ctrl+Z 可復原。 *Where:* 時間軸的圖層。 *Since:* 2.603.0

### 關鍵影格

- **關鍵影格** — 位置、縮放、旋轉、不透明度和文字顏色，在畫布上和合成中補間過渡。 *Where:* Layers 面板中的 Key 按鈕. *Since:* 2.379.0
- **緩動** — 線性、緩入、緩出、緩入緩出或定格。 *Where:* 關鍵影格選單
- **圖表編輯器** — 數值圖表和速度圖表，關鍵影格和貝塞爾手柄均可拖曳；一鍵應用 Easy Ease、線性和定格。 *Where:* Properties 中的 📈 Graph 按鈕. *Since:* 2.489.0
- **運動模糊、Posterize Time、Echo** — 模糊圖層的運動（快門角度、取樣數）、以較低幀率定格顯示，或在其後拖出一串副本。 *Where:* 圖層 Properties 中的 ⏱ Time. *Since:* 2.500.0
- **曲線式時間重對映** — 選擇影片片段每個時刻顯示源素材的哪一秒：正放、倒放、凍結、加快或放慢，用曲線上的關鍵影格控制，並可在播放頭處 ◇ Key 和 ❄ Freeze。 *Where:* 影片片段 🎬 Speed 中的 ⏱ Time remap. *Since:* 2.501.0
- **生成器圖層：Fractal Noise 與 Gradient Ramp** — 用 🌫 工具點選一下，即可在畫面上生成動態碎形雜訊；拖曳一下則生成線性或徑向漸層；所有設定均可設關鍵影格。 *Where:* 時間軸畫布上的 🌫 工具，圖層 Properties 中的 🌫 Generator. *Since:* 2.505.0
- **湍流置換與置換貼圖** — 用運動的雜訊或另一個圖層的畫面推動任意圖層的像素；合成結果一致，影片圖層也包括在內。 *Where:* 圖層 Properties 中的 〰 Distort. *Since:* 2.505.0
- **粒子** — 用 🌫 工具 Shift+點選即可建立粒子發射器（點、線或盒形），可設定速度、方向、擴散、重力、風和五種粒子形狀；所有設定均可設關鍵影格，且每次繪製的畫面都完全相同。 *Where:* 時間軸畫布上的 🌫 工具，圖層 Properties 中的 🌫 Generator (Particles). *Since:* 2.506.0
- **光線** — 任意圖層的明亮部分從某一點向外射出光束，延伸到圖層邊緣之外；合成時，影片圖層會由頁面整體烘焙。 *Where:* 圖層 Properties 中的 ☀ Light rays. *Since:* 2.506.0
- **操控點** — 在圖層上釘上圖釘，拖曳圖釘即可像木偶一樣彎曲圖層；其他圖釘保持不動，圖釘還可設關鍵影格，使圖層隨時間運動。 *Where:* 時間軸畫布上的 📌 Puppet 工具（Shift+W），圖層 Properties 中的 📌 Warp. *Since:* 2.507.0
- **網格變形** — 在圖層上放置最多 8 × 8 個點的網格，拖曳這些點即可沿平滑曲線彎曲畫面；可設關鍵影格，合成結果一致，影片圖層也包括在內。 *Where:* 圖層 Properties 的 📌 Warp 中的 ⌗ Mesh warp. *Since:* 2.507.0
- **音訊 → 關鍵影格** — 將任意屬性（不透明度、縮放、位置、旋轉、生成器數值）按聲音的響度、低音、中音或高音設關鍵影格，從安靜時的數值到響亮時的數值，並精簡為真正需要的關鍵影格。 *Where:* 圖層 Properties 中的 ♪ Audio → keys. *Since:* 2.508.0
- **音訊波形與頻譜圖層** — 把聲音畫出來的圖層：播放頭附近的波形（波形、線條、柱狀）或其頻率（柱狀、線條、圓形）；所有設定均可設關鍵影格；可針對一個片段或全部聲音。 *Where:* 在時間軸畫布上用 🌫 工具 Alt+點選 / Alt+Shift+點選. *Since:* 2.508.0
- **表示式中的 audio()** — 任意時刻混音的響度、低音、中音或高音（0..1），可用於任意屬性的表示式。 *Where:* 屬性上的 ƒx 及其預設. *Since:* 2.508.0
- **運動草圖** — 時間軸播放時在畫布上按住並移動：圖層跟隨指標移動，其路徑變為位置關鍵影格，並精簡為真正需要的關鍵影格。 *Where:* 時間軸畫布上的 ✍ 工具（Shift+K），圖層 Properties 中的 〰 Motion. *Since:* 2.509.0
- **搖擺器** — 以關鍵影格形式為任意屬性新增隨機運動（頻率、幅度、平滑或尖銳、位置 x / y 分開、種子），疊加在已有運動之上。 *Where:* 圖層 Properties 的 〰 Motion 中的 ≈ Wiggler. *Since:* 2.509.0
- **平滑器** — 在容差範圍內對屬性的關鍵影格求平均並精簡：關鍵影格更少，形狀不變。 *Where:* 圖層 Properties 的 〰 Motion 中的 ⌇ Smoother. *Since:* 2.509.0
- **3D 空間中的 2D 圖層** — 任意圖層都可以變成具有深度和 x / y 旋轉的卡片，由可設關鍵影格的 3D 相機（位置、朝向、變焦）以透視方式觀察，並配有環繞 / 推拉 / 平移工具。 *Where:* 圖層 Properties 中的 🧊 3D，🧊 工具（Shift+O）. *Since:* 2.510.0
- **3D 卡片的景深與光照陰影** — 卡片根據與焦點的距離產生模糊，光源會把卡片的形狀作為陰影投射到後方的卡片上。 *Where:* 3D 圖層 Properties 中的 🎥 3D camera. *Since:* 2.510.0
- **可變遮罩羽化** — 每個遮罩點都可以有自己的羽化值（用 Mask Pen 按住 Shift 拖曳該點）；邊緣在各點之間平滑過渡，動畫路徑也一樣。 *Where:* 時間軸畫布上的 ✒ Mask Pen，Properties 中的 ✒ Masks. *Since:* 2.511.0
- **資料驅動動畫** — 將 CSV 或 JSON 匯入為帶目前行的資料集；文字中使用 {{set.column}}，表示式中使用 data()，還可將某一列逐行設為任意屬性的關鍵影格。 *Where:* 圖層 Properties 中的 📋 Data & fields. *Since:* 2.511.0
- **公開的範本欄位** — 將圖層的顏色、不透明度、位置、縮放或旋轉標記為欄位；在一個清單中編輯所有欄位，範本拖入時會提供這些欄位。 *Where:* 圖層 Properties 中的 📋 Template fields，🧩 Templates. *Since:* 2.511.0
- **Lottie (JSON) 匯出** — 將圖片和文字圖層匯出為適用於網頁和應用的 Lottie 動畫：移動、縮放、旋轉和淡入淡出匯出為帶緩動的真正動畫圖層，效果圖層匯出為幀；已用 lottie-web 驗證。 *Where:* 📤 Export → ⤓ Lottie (JSON). *Since:* 2.512.0
- **時間軸的畫面尺寸** — 寬 × 高、尺寸預設（從 4K 到直向和方形），以及畫布和合成共用的鎖定長寬比；V1 會適配到畫面內並置中。 *Where:* Timeline 面板頂部的欄. *Since:* 2.513.0
- **在整個鏡頭中摳出主體** — 點選主體（或框選），它就會在整個片段中被追蹤（SAM 2、AI 遮罩或內建方法），可最佳化邊緣，結果為一個透明影片圖層。 *Where:* 影片片段 Properties 中的 🧍 Cut out. *Since:* 2.515.0
- **影片內容識別填充** — 從每個影格中移除摳出的主體或遮罩區域，並用周圍幀（+ 一張參考幀）填充。 *Where:* 影片片段 Properties 中的 🩹 Remove. *Since:* 2.515.0
- **3D 攝影機追蹤器** — 解算相機和場景中的點，選擇點並將圖層平放、豎立或朝向相機放置；3D 相機跟隨解算結果（包括滾轉）。 *Where:* 影片片段 Properties 中的 📷 3D camera track. *Since:* 2.515.0
- **任意設定均可設關鍵影格** — 每個顏色、效果、遮罩、文字和時間設定旁的 ◇ 可在播放頭處為其設關鍵影格（之後修改即會自動設關鍵影格）；Graph Editor 會顯示這些關鍵影格，合成結果一致。 *Where:* 片段 Properties 和 🎨 Colour 對話方塊中的 ◇. *Since:* 2.516.0
- **運動追蹤** — 在片段中以亞像素精度追蹤一個點、兩個點（縮放和旋轉）、四個角點或一個平面（平面追蹤），然後將其應用到圖層的位置，或將圖層釘入其中。 *Where:* 影片片段 Properties 中的 🎯 Track. *Since:* 2.499.0
- **邊角定位** — 將圖層繪製到四個角點中，角點可來自追蹤或手動拖曳；合成結果與畫布一致。 *Where:* 圖層 Properties 中的 ▢ Corner pin. *Since:* 2.499.0
- **貝塞爾遮罩** — 每個圖層可用鋼筆繪製多個遮罩（角點和曲線），支援相加、相減、交集和差集，以及羽化、擴充功能、不透明度、反轉和動畫路徑；適用於圖片、文字、形狀和影片。 *Where:* ✒ Mask Pen（Shift+M）以及圖層 Properties 中的 ✒ Masks. *Since:* 2.498.0
- **表示式** — 圖層屬性（位置、縮放、旋轉、不透明度、錨點、形狀和文字動畫器數值）上的簡短公式：wiggle、迴圈、延遲、範圍、隨機、連結到其他圖層；輸入時即時檢查；合成會遵循表示式。 *Where:* 圖層 Properties 中的 ƒx Expressions. *Since:* 2.497.0
- **漂浮關鍵影格** — 位置關鍵影格的時間沿運動路徑自動調整，使其與相鄰關鍵影格之間保持勻速。 *Where:* Graph Editor 中的 Rove. *Since:* 2.496.0
- **Easy Ease** — 讓關鍵影格緩入緩出，或只緩動一側。 *Where:* Properties，F9（Shift+F9 緩入，Ctrl+Shift+F9 緩出）. *Since:* 2.489.0
- **錨點** — 位置以它為基準放置，縮放和旋轉以它為中心；可設關鍵影格；移動錨點時圖層保持不動。 *Where:* Properties 中的 ⊕ Anchor. *Since:* 2.489.0
- **曲線運動路徑** — 位置路徑繪製在畫布上，可用貝塞爾手柄彎曲；一鍵 Smooth path。 *Where:* 畫布，↝ Smooth path. *Since:* 2.489.0
- **父子關係** — 圖片、文字、空物件或（自 2.495.0 起）影片圖層跟隨另一個圖層的位置、旋轉和縮放；選擇或清除父級時圖層保持不動，合成也會遵循父子關係。 *Where:* Properties 中的 ⛓ Parent. *Since:* 2.490.0
- **空物件** — 用於設關鍵影格和作為其他圖層父級的空控制圖層；永遠不會被合成。 *Where:* Properties 中的 ＋ Null. *Since:* 2.490.0
- **混合模式** — 每個圖層可設 Multiply、Screen、Overlay、Darken、Lighten、Color Dodge 和 Burn、Hard 和 Soft Light、Difference、Exclusion、Add 以及（自 2.495.0 起）Hue、Saturation、Color 和 Luminosity，在畫布上和合成中均生效。 *Where:* Properties 中的 ◐ Blend. *Since:* 2.491.0
- **軌道遮罩** — 只在上方圖層存在的地方顯示該圖層（alpha 或亮度，或反轉）；可實現文字中的影片等效果。 *Where:* Properties 中的 ▣ Matte. *Since:* 2.491.0
- **形狀圖層** — 用 Shape 工具繪製的矩形、橢圓、星形和多邊形，可使用純色或漸層填充以及描邊。 *Where:* 畫布工具列中的 ◆（Q）. *Since:* 2.492.0
- **形狀操作器** — Trim Paths、Repeater、Offset Paths、Pucker & Bloat、Twist、Zig Zag、Wiggle Paths 和 Round Corners，所有數值均可設關鍵影格。 *Where:* 形狀圖層的 Properties. *Since:* 2.492.0
- **手繪形狀** — 手繪閉合形狀或開放線條，自動平滑；按住 Alt 可將其作為另一條路徑新增到所選形狀圖層。 *Where:* ✎ Freehand 工具（Shift+Q）. *Since:* 2.496.0
- **合併路徑** — 將一個形狀圖層中的多條路徑以相加、相減、交集或排除方式組合，包括鏤空；其後的操作器作用於合併後的輪廓。 *Where:* 形狀圖層 Properties 中的 ⧉ Paths 和 ⊕ Merge Paths. *Since:* 2.496.0
- **文字動畫器** — 對範圍所選的字母、字詞或行進行移動、旋轉、縮放、淡化、拉開間距、模糊或改色；提供 Typewriter、Fade up、Pop in、Slide in、Wave 和 Blur in 預設；所有數值均可設關鍵影格。 *Where:* 文字圖層 Properties 中的 ✨ Text Animators. *Since:* 2.493.0
- **路徑文字** — 字母沿弧線、圓形、波浪或形狀圖層的輪廓排列，並隨之轉向；起點可設關鍵影格。 *Where:* 文字圖層 Properties 中的 〰 On a path. *Since:* 2.496.0
- **編輯關鍵影格** — 點選片段上的菱形，可設定其不透明度、音量、位置、縮放、旋轉、顏色和緩動。 *Where:* 時間軸
- **拖曳和刪除關鍵影格** — 沿片段拖曳；右鍵點選、Alt+點選或按 Delete 可刪除一個關鍵影格。 *Where:* 時間軸. *Since:* 2.385.0
- **音量關鍵影格** — 聲音片段同樣適用。 *Where:* 聲音片段
- **效果關鍵影格** — 模糊、銳化、發光、暗角、顆粒和裁切在關鍵影格之間變化。 *Where:* 片段的 Effects. *Since:* 2.412.0

### 編輯工具與按鍵

- **波紋、滾動、滑移和滑動** — 修剪並移動其後的所有內容、移動剪下點、顯示其他幀，或在相鄰片段之間滑動。 *Where:* 按鍵 V、B、N、Y、U. *Since:* 2.407.0
- **分割** — 在位置標記處分割。 *Where:* Ctrl+K. *Since:* 2.410.0
- **軌道目標** — 一次分割所有設為目標的圖層。 *Where:* 每個圖層頭部的目標按鈕. *Since:* 2.412.0
- **J / K / L 穿梭播放** — 以 2x、4x、8x 倒放或正放；逐幀步進。 *Where:* 時間軸面板. *Since:* 2.411.0
- **編輯點與首尾** — 跳到上一個或下一個編輯點、開頭或結尾。 *Where:* 方向鍵、Home、End. *Since:* 2.410.0
- **在倒放和變速片段上編輯** — 編輯工具和分割在變速片段上同樣精確到幀。 *Where:* 時間軸. *Since:* 2.413.0
- **時間軸復原 / 重做** — 對時間軸的每次編輯都是一個步驟：使用其選單列中的 ↶ / ↷，或在圖層上按 Ctrl+Z / Ctrl+Shift+Z。 *Where:* 時間軸。 *Since:* 2.603.0
- **▯ 幀：點選一幀，按 Del 刪除** — 一種時間軸工具，用於選擇某個圖層上的單幀（點選，拖曳選多幀，Shift+點選，← / →）；按 Del / ⌫ 將其從該圖層中剪掉併合攏空隙，↶ 可恢復。 *Where:* 時間軸的選單列 ▸ ▯（或在圖層上按 F）. *Since:* 2.611.0
- **剪下後的片段仍是一個片段** — 對跨越片段的幀執行 ✂ Cut / Del，會把前後兩部分連線成一個連續片段（影片 / 聲音會生成一個幀精確的 "-join" 檔案；圖片則只是變短）；一次 ↶ 即可復原。預覽會提前一秒載入下一個片段，因此剪下處絕不會閃黑。 *Where:* 時間軸 ▸ ✂ Cut（開啟波紋）. *Since:* 2.612.0
- **播放時標記 ▼ 範圍** — 預覽播放時按一下 Ctrl 標記範圍的開始，再按一下標記結束，可在高亮的圖層上標記任意多個，每個範圍顏色不同；拖曳 ▼ 可移動它（預覽會顯示該幀）。 *Where:* 時間軸（Ctrl），時間標尺中的 ▼. *Since:* 2.613.0
- **選擇範圍，用 ✂ Cut 剪掉** — 點選 ▼ 選擇其範圍，Ctrl / Shift + 點選可選擇更多；✂ Cut（以及 ⏩ / ✕）作用於所選範圍，未選擇時作用於全部範圍。 *Where:* 時間軸標尺的 ▼ + 選單列的 ▼ 組. *Since:* 2.614.0
- **✂ 剪掉所有範圍 / ⏩ 加速範圍** — 一次剪掉所有已標記的範圍（被剪多次的片段仍是一個片段），或將每個範圍以 2× - 10× 的速度播放，快進渲染畫面。 *Where:* 時間軸的選單列 ▸ ▼ 組. *Since:* 2.613.0
- **✂ 到新圖層** — 一個核取方塊，勾選後剪下或 Ctrl+K 分割之後的部分會放到正上方的新圖層上。 *Where:* 時間軸的選單列. *Since:* 2.612.0
- **✨ 自動轉場；🔇 影片聲音** — 在不同圖層的影片片段之間的每個剪下點新增 N 幀轉場，不移動任何片段（與歌曲的口型同步保持精確——前一個片段會延續到下一個片段之下）；一個按鈕即可將所有影片圖層靜音 / 取消靜音，只播放完整的歌曲。 *Where:* 時間軸工具列 ▸ ✨ Auto transition [frames] [type]、🔊 Video sound。 *Since:* 2.572.0

### 標記與時間碼

- **標記** — 帶名稱、顏色和註釋的旗標；跳到下一個和上一個標記。 *Where:* 按鍵 M. *Since:* 2.410.0
- **標記範圍與片段標記** — 帶長度的標記，以及固定在片段某一幀上的標記。 *Where:* 標記編輯器，Ctrl+Shift+M. *Since:* 2.412.0
- **時間碼** — HH:MM:SS:FF，可設起始時間和幀率；29.97 和 59.94 時使用丟幀時間碼。 *Where:* 位置旁邊. *Since:* 2.407.0

### 速度

- **速度** — 10 到 1000 %，片段長度隨之變化。 *Where:* 片段的 Speed 摺疊區. *Since:* 2.406.0
- **倒放與變速** — 倒放，或沿片段逐漸改變速度。 *Where:* 片段的 Speed 摺疊區. *Since:* 2.406.0
- **慢放幀** — 重複幀、幀混合或光流。 *Where:* 片段的 Speed 摺疊區. *Since:* 2.406.0
- **畫布上的倒放聲音** — 倒放或變速片段的聲音只渲染一次，播放時與畫面同步。 *Where:* 畫布. *Since:* 2.417.0

### 調色

- **風格預設與滑塊** — 青橙色調、暖調膠片、冷調夜景等；曝光、對比度、飽和度、色溫、色調和色相。 *Where:* 片段的 Colour 摺疊區. *Since:* 2.406.0
- **LUT** — 匯入任意 3D .cube LUT 並調節混合程度。 *Where:* 片段的 Colour 摺疊區. *Since:* 2.406.0
- **色輪與曲線** — 暗部（lift）、中間調（gamma）和亮部（gain）色輪；主曲線和 RGB 曲線。 *Where:* Colour 對話方塊. *Since:* 2.407.0
- **HSL 二級調色** — 最多六個色相範圍，可分別偏移色相、調整飽和度或提亮。 *Where:* Colour 對話方塊. *Since:* 2.407.0
- **色相曲線** — 色相對色相、色相對飽和度。 *Where:* Colour 對話方塊. *Since:* 2.412.0
- **示波器** — 波形圖、RGB 分量圖、向量示波器和直方圖。 *Where:* Colour 對話方塊. *Since:* 2.407.0
- **色彩匹配** — 將片段的曲線設定為與另一個片段匹配。 *Where:* Colour 對話方塊. *Since:* 2.415.0
- **自動調色** — 自動設定片段的白平衡和色階（灰色變回灰色，黑白拉滿），依據片段中的幾格畫面；可只調白平衡或只調色階，可調強度，單一片段或全部片段。結果寫入 R / G / B 曲線，可繼續微調。 *Where:* Colour 對話方塊 → ✨ Auto colour。 *Since:* 3.23.0
- **🎛 色彩管理 - 攝影機 Log、ACEScct、ACES 2.0** — 片段的 Input：Camera Rec.709、sRGB、Apple Log / Apple Log 2、ARRI LogC3 / LogC4、Sony S-Log3（S-Gamut3、S-Gamut3.Cine、Venice）、Canon Log 2 / 3、Panasonic V-Log、RED Log3G10、Blackmagic Film Gen 5、DaVinci Intermediate、DJI D-Log — 依廠商的曲線與色域轉入 ACES；調色在 ACEScct 中進行（曝光與白平衡在線性光中，對比度以 18% 灰為中心），ACES 2.0 輸出（SDR 100 nits）產生 Rec.709 或 sRGB 畫面（時間軸的 Output）。預設為 Display（不轉換），現有片段不變。⇉ Same file 讓同一檔案的所有片段使用相同的 Input。已與 OpenColorIO 2.6 對照；畫布與成片使用同一張表。 *Where:* Colour 對話方塊 → 🎛 Colour space。 *Since:* 3.41.0
- **所見即所得** — 調色結果烘焙為一張由畫布和合成共用的查詢表。 *Where:* 畫布
- **HDR 片段色調對映** — 手機拍攝的 HDR 影片會經過色調對映後放入影片。 *Where:* 合成. *Since:* 2.417.0

### 效果與調整圖層

- **效果** — 模糊、銳化、發光、暗角、顆粒、裁切、綠幕 / 藍幕去背和防抖。 *Where:* 片段的 Effects. *Since:* 2.409.0
- **扭曲效果** — 鏡頭、鏡像和變形（波浪、旋渦）。 *Where:* 片段的 Effects. *Since:* 2.415.0
- **防抖模式** — 平滑或鎖定，預覽畫面穩定。 *Where:* 片段的 Effects. *Since:* 2.413.0
- **🎯 AI 對焦（景深、移焦）** — 深度模型（Depth Anything V2 Small，在本機執行）判斷畫面中每處的遠近；你指定的點保持清晰，其餘依距離模糊（模糊程度、清晰深度）；⌖ 在畫面上選點，◆ 移焦關鍵影格讓焦點隨時間移動，關鍵影格之間焦點鎖定在該位置的物體上。每個片段只產生一次，畫布和 ⚙ 編譯都會播放；首次使用時下載（約 190 MB，CPU 執行）。*位置:* 影片片段的 ✨ 效果 ▸ 🎯 對焦。*版本:* 3.37.0
- **🙂 影片人臉修飾** — 逐影格找到並追蹤人臉（OpenCV 的 YuNet），只對皮膚磨皮（保留邊緣）、提亮和暖色，眼睛、頭髮和背景保持不變。每個片段只產生一次，畫布和 ⚙ 編譯都會播放；首次使用時下載該部件。*位置:* 影片片段的 ✨ 效果 ▸ 🙂 人臉修飾。*版本:* 3.37.0
- **⏱ 效能測試與壓力專案** — 每次產生相同的 1 小時、764 個片段的剪輯（1,200 條字幕，可選 4K 素材），在應用程式中開啟並計時：載入、繪製、儲存、預覽、跳轉、選擇、捲動、播放、伺服器；時長帶來的增量受預算約束。發現並修正：1 小時的時間軸無法儲存或編譯（413）、選擇片段會重繪所有圖層、播放時反覆重算整個時間軸。*位置:* `node scripts/perf-harness.js`（docs/PERF.md）。*版本:* 3.38.0
- **🎞 逐格精確預覽（WebCodecs）** — MP4 / MOV 片段的靜止畫面（暫停、定位、拖曳、逐格）由瀏覽器自己的視訊解碼器提供，而不是 video 元素：每次都是準確的那一格，包括 B 幀與較長的關鍵幀間隔；只讀取檔案索引，再讀取各格的位元組。播放預設仍用 video 元素；傳輸列的 🎞 可切換為關閉、開啟，或播放時也使用（🎞▶）。WebM、顯示卡不支援的 HEVC 以及倒轉 / 變速 / 快速播放仍走 video 元素。效能測試可比較（`--decoder off | on | play`）。
- **調整圖層** — 作用於其下方所有內容的調色和效果。 *Where:* 時間軸工具列. *Since:* 2.409.0

### 遮罩與追蹤

- **遮罩（電動視窗）** — 帶羽化和反轉的橢圓或方框，用於限定調色和效果的範圍。 *Where:* Colour 面板. *Since:* 2.416.0
- **追蹤** — 遮罩跟隨目標直到片段結束。 *Where:* Colour 面板. *Since:* 2.416.0

### 聲音與混音

- **清理** — 人聲清晰度、降噪和增益，支援前後對比預覽。 *Where:* 片段的 Sound 摺疊區. *Since:* 2.406.0
- **均衡器、多段處理與混響** — 可用於任意片段的聲音。 *Where:* 片段的 Sound 摺疊區. *Since:* 2.412.0
- **J / L 剪輯** — 片段的聲音提前開始或延後結束。 *Where:* 片段的 Sound 摺疊區. *Since:* 2.407.0
- **連結的聲音** — 影片的聲音作為單獨的連結片段；可取消連結或重新連結。 *Where:* 片段的 Properties. *Since:* 2.412.0
- **Mix 對話方塊** — 人聲、音樂和音效角色，閃避（ducking）以及按目標值調整響度。 *Where:* 時間軸的 Mix 按鈕. *Since:* 2.406.0
- **軌道混音器** — 每條軌道和主輸出各有推子、聲像、靜音、獨奏和即時電平表。 *Where:* 時間軸選單列. *Since:* 2.415.0
- **⚡ 軌道動態** — 每條軌道自己的匯流排上有閘門、去齒音、壓縮器和限幅器，附預設（Voice、Podcast、Music bed、Loud & tight、Limiter only）；壓縮器和限幅器可即時試聽。 *Where:* 混音器 ▸ 通道條上的 ⚡。 *Since:* 3.26.0
- **🎙 片段人聲隔離** — 只保留人聲（去掉雜訊、音樂和房間聲），0 – 100 %；產生一次後可在 🎧 before / after 中試聽，匯出時也會使用。 *Where:* 片段的 🎧 Sound ▸ 🎙 isolate。 *Since:* 3.26.0
- **🎙 旁白錄音** — 時間軸播放的同時，把麥克風直接錄到播放頭位置：預捲幫你準時開口，在入點 / 出點之間插入錄音（punch in / out），依延遲對齊，每次錄音疊放在 VO 軌道上（不覆蓋），附即時電平表和削波 / 無聲提醒。 *Where:* 時間軸選單列 ▸ 🎙，或混音器中聲音軌道通道條上的 🎙。 *Since:* 3.27.0
- **🌐 AI 配音** — 聽取片段中的語音，用應用程式自己的語言模型翻譯，再用說話者自己的聲音（從片段複製）或已儲存的聲音重新朗讀；每行放在原本的時間（為了放得下最多加快到 1.3 倍），背景可選片段的音樂和音效（音源分離去掉人聲）、壓低的原聲或無聲；放到新的 DUB 軌道上，片段自己的聲音關閉（↩ 可恢復）；各行可編輯後重新朗讀。全部在本機執行，畫面中的口型不會改變。 *Where:* 片段的 🎧 Sound ▸ 🌐 Dub…。 *Since:* 3.31.0
- **👄 配音後的口型同步** — 讓畫面中的口型對上配音的話；可選引擎：LatentSync 1.6（最清晰，需 18 GB 顯示記憶體）、LatentSync 1.5（8 GB）或 MuseTalk 1.5（最快）；只有選取且本機沒有時才下載；片段隨後播放同步後的影片（↩ Original picture 可恢復）。 *Where:* 片段的 🎧 Sound ▸ 🌐 Dub… ▸ 👄 Lip sync；設定 ▸ 附加元件 ▸ 👄 Lip sync。 *Since:* 3.32.0
- **🗣 依說話者的字幕** — 每行是誰說的：區分不同的聲音（說話者偵測 - 首次使用時下載），換人說話就開始新的字幕，每位說話者有自己的顏色，也可在前面顯示名字（「SAM: …」）；可改名、改顏色或修改某條字幕的說話者；畫布和匯出影片中顯示一致。 *Where:* 時間軸的 💬 Captions ▸ 🗣 per speaker；設定 ▸ 附加元件 ▸ 🗣 Speaker detection。 *Since:* 3.33.0
- **🎥 依說話者自動切換多機位** — 為每位說話者指定一個機位，剪輯跟隨說話的人：在開口前一刻切換，不產生比設定更短的鏡頭（簡短的回應保持在前一位說話者），停頓時可切到全景機位；說話者來自字幕的說話者，或從多機位的聲音中偵測。 *Where:* 🎥 Multi-camera ▸ 🗣 Auto-switch by who speaks。 *Since:* 3.34.0
- **⇵ 棋盤式對白** — 把每位說話者的台詞（帶短暫餘量）切到各自的聲音軌道（🗣 名字），每個聲音有自己的推桿；↩ 可合併回去。 *Where:* 💬 Captions ▸ 🗣 Speakers ▸ ⇵ Split the dialogue by speaker。 *Since:* 3.34.0
- **😀 貼紙、表情與 GIF** — 時間軸上的素材庫：所有表情（依名稱搜尋）、bitGen 自己的貼紙（箭頭、標註、可寫字的徽章，任意顏色），以及你自己的 PNG、WebP、SVG、GIF、APNG 資料夾（可加標籤）；一次搜尋全部找到；點擊即放到播放頭處的新圖層上，高度為畫面的三分之一，可直接移動；動態 GIF 在預覽和匯出中循環播放。 *Where:* 時間軸選單列 ▸ 😀。 *Since:* 3.29.0
- **AI 中間幀（RIFE）** — 由 RIFE 在片段原有幀之間繪製新幀的慢動作（每幀最多 8 張），比重複或混合更流暢，比光流更少拖影；可在任何顯示卡（Vulkan）或 CPU 上執行，只產生一次並保存在專案快取中；透明片段或未安裝 RIFE 時改用光流並說明。 *Where:* 片段的 Speed 摺疊區 ▸ Frames ▸ AI (RIFE)；設定 ▸ 附加元件 ▸ RIFE。 *Since:* 3.30.0
- **波形** — 每個聲音片段都顯示其波形。 *Where:* 聲音圖層. *Since:* 2.64.0

### 字幕與文字稿

- **由語音生成字幕** — 所有有人聲的內容都在本地轉錄，並放在各片段所在的位置。 *Where:* 時間軸的 Captions 按鈕. *Since:* 2.406.0
- **編輯字幕及其樣式** — 時間、文字、字型、字號、顏色、描邊或底框、位置。 *Where:* Captions 對話方塊. *Since:* 2.406.0
- **燒錄或 .srt** — 燒錄進影片，和 / 或在旁邊生成 .srt。 *Where:* Captions 對話方塊. *Since:* 2.406.0
- **動畫字幕** — 依語音逐字顯示：強調正在說的詞、卡拉OK式填色、詞語放大彈出、隨說隨現、一次一個詞；可全部大寫。手動輸入的字幕也會動畫。 *Where:* Captions 對話框 → Style。 *Since:* 3.21.0
- **字幕預設** — 24 種現成樣式（Classic、Highlight、Karaoke、Pop、Word by word、One word、Boxed、Neon、Minimal、Subtitle band、Comic、Glow；3.36.0 新增：Podcast、Bold red pop、Typewriter、News ticker、Cinema、Gaming、Sunset karaoke、Story、Low-key、Pastel box、Headline、Mint karaoke），套用後可隨意修改。 *Where:* Captions 對話框 → Style → Preset。 *Since:* 3.21.0
- **字幕翻譯** — 用應用程式內建的語言模型（與提示詞停靠欄相同：本機或你自己的端點）翻譯所有字幕；時間保持不變，每種語言都可編輯。 *Where:* Captions 對話框 → Languages → 🌐 Translate。 *Since:* 3.22.0
- **雙語字幕** — 顯示原話、譯文或兩者（譯文在原話下方一行，原話保留動畫）。 *Where:* Captions 對話框 → Languages → show。 *Since:* 3.22.0
- **每種語言一個 .srt** — 匯出時寫出 `<movie>.srt` 以及每種譯文的 `<movie>.<語言>.srt`；⬇ 可立即下載。 *Where:* Captions 對話框 → Languages。 *Since:* 3.22.0
- **基於文字稿編輯** — 選擇詞語，將其剪掉或只保留它們；刪除停頓和填充詞。 *Where:* 時間軸的 Transcript 按鈕. *Since:* 2.408.0
- **文字稿範圍** — 目前片段、其所在圖層或整個序列。 *Where:* Transcript 對話方塊. *Since:* 2.414.0
- **場景切換點** — 在鏡頭切換處分割片段，或在那裡放置標記。 *Where:* Transcript 對話方塊. *Since:* 2.408.0

### 多機位、巢狀與代理

- **多機位** — 按聲音同步各機位，用按鍵 1 到 9 即時切換；可展平為普通片段。 *Where:* 時間軸. *Since:* 2.416.0
- **巢狀序列** — 將另一條時間軸合成為一個片段，它變化時會重新渲染。 *Where:* 時間軸選單列. *Since:* 2.414.0
- **代理** — 為大體量素材生成小副本用於播放；影片使用原始素材。 *Where:* 時間軸. *Since:* 2.416.0

### 播放

- **渲染條** — 顯示哪些區段可即時播放、可能丟幀、負載過重或已渲染。 *Where:* 標尺下方. *Since:* 2.418.0
- **渲染預覽** — 合成一次，即可在已渲染的區段以全速播放與成片完全一致的畫面。 *Where:* Render 按鈕. *Since:* 2.418.0
- **遲到幀計數與播放解析度** — 播放時使用全尺寸、二分之一或四分之一尺寸。 *Where:* 播放按鈕旁邊. *Since:* 2.418.0
- **GPU 合成器** — 播放時在顯示卡上合成圖層。 *Where:* GPU 開關. *Since:* 2.420.0
- **懸停時間 + 播放速度** — 指標所在位置的時間顯示在時間軸上方的小框中；預覽可以 0.125× - 8× 的速度播放。 *Where:* 時間軸；預覽下方的速度清單. *Since:* 2.613.0

### 時間軸中的 AI

- **新鏡次** — 在片段自己的槽位中重新渲染，並可在各鏡次之間切換。 *Where:* AI 選單. *Since:* 2.420.0
- **延長** — 從片段的最後一個影格接續生成更多秒數。 *Where:* AI 選單. *Since:* 2.420.0
- **B-roll 補充鏡頭** — 填充 V1 上的空白區段，或在某個範圍上插入切出鏡頭。 *Where:* AI 選單. *Since:* 2.420.0
- **踩點剪輯** — 找出歌曲的節拍，然後在節拍處放置標記或剪下片段。 *Where:* AI 選單. *Since:* 2.420.0
- **🧬 變形** — 在兩個圖層之間讓一個角色變成另一個角色：寫出兩個角色，選擇這兩個圖層；提示詞會自動寫好，首幀 / 尾幀會自動擷取，由影片模型渲染，結果放在兩者之間的 🧬 Morph 圖層上，圖層 2 會後移到它之後開始。 *Where:* 時間軸的圖層面板 ▸ 🧬 Morph 分頁. *Since:* 2.610.0
- **✨ 時間軸上的自動剪輯** — 把圖片和影片按音樂剪輯：找出歌曲的節拍，每個剪下點都在節拍上；LLM 用 video-shotcraft 的剪輯技法規劃鏡頭（停留的開場、主角鏡頭、熱鬧與平靜鏡頭交替並穿插標題卡的攀升段、高潮結尾、停留的收尾；每個鏡頭一種運動——推近、拉遠、平移、上升、Ken Burns、漂移、急推變焦、分步變焦、脈動；轉場——切換、疊化、推移、甩鏡、變焦——按兩側的能量選擇），沒有 LLM 時用 bitGen 自己的規劃；可修改的故事板，然後用時間軸自己的關鍵影格、標題、末尾淡出的歌曲放到新時間軸上，檢查後即可 ⚙ Compile。 *Where:* Timeline ▸ ✨。 *Since:* 2.894.0
- **✨ 自動剪輯第 2 部分：聲音、閃白、變速、先看一遍** — 🔊 bitGen 自己的音效（在專案中由 ffmpeg 生成）與畫面對齊：在推移 / 變焦轉場上達到峰值的呼嘯聲、甩鏡的嗖聲、急推變焦的衝擊聲、閃白切 / 分步變焦 / 定格的打擊聲、標題卡的滴答聲、上升音 → 衝擊聲 → 閃光聲的收尾；絕不像機關槍；閃白切轉場（硬切上的白色畫面）；影片的定格後追上和慢動作（時間重對映）；👁 視覺模型檢視每張圖片 / 每段影片，LLM 按內容挑選鏡頭；提示詞面板中的 "auto edit …"。 *Where:* Timeline ▸ ✨、提示詞面板。 *Since:* 2.895.0
- **🎞 帶素材槽的整片影片範本** — 類似 CapCut 的「使用範本」：從十個範本（Quick promo、Beat montage、Travel diary、Product showcase、Before / After、Event recap、Photo slideshow、Tutorial intro、Story hook、Top 3 countdown）中選一個，填寫文字，勾選你的素材——它們依序進入素材槽——固定的分鏡依你的歌曲節拍（或範本自己的節奏）剪輯，帶有運鏡、轉場、標題卡和文字；可隨意修改，然後 ✔ 產生。💾 另存為範本可把任何分鏡儲存為你自己的範本（素材變成素材槽，文字變成欄位）。*位置:* 時間軸 ▸ ✨ 自動剪輯 ▸ 🎞 範本。*版本:* 3.36.0

### 路徑圖層

- **路徑圖層** — 繪製一條路徑，讓主體（動物、人物、車輛）沿路徑移動，可設定大小和速度。 *Where:* 時間軸欄的 Path layer 按鈕. *Since:* 2.387.0
- **原地或沿路徑** — 用關鍵影格移動的綠幕片段，或由 Wan ATI 讓主體自己行進。 *Where:* 路徑圖層的面板. *Since:* 2.387.0
- **去背** — AI 遮罩或色度去背；每個路徑圖層都是透明的。 *Where:* 路徑圖層的面板. *Since:* 2.387.0

### 相機路徑

- **相機面板** — 預設，以及搖攝、俯仰、滾轉、高度、推拉和鏡頭關鍵影格，提供相機檢視、頂檢視和側檢視。 *Where:* 時間軸欄的 Camera. *Since:* 2.399.0
- **相機工具** — 在畫布上拖曳即可搖攝、俯仰、滾轉、改變高度和推拉。 *Where:* Shift+C. *Since:* 2.399.0
- **用於生成** — 告訴每個影片模型它能遵循的運鏡。 *Where:* Camera 面板. *Since:* 2.399.0
- **精確路徑引導** — 一張帶深度的圖片沿路徑飛行，生成引導影片。 *Where:* Camera 面板. *Since:* 2.399.0

### 時間軸上的 3D 圖層

- **3D 文字與模型** — 擠出的 3D 文字，或 FBX、OBJ、GLB 和 glTF 模型，可像任何圖層一樣移動和設關鍵影格。 *Where:* T 下方的 3D 按鈕. *Since:* 2.382.0
- **3D 控制項** — 用 G、R 和 S 在 3D 空間中移動、旋轉和縮放。 *Where:* 移動工具. *Since:* 2.385.0
- **材質與燈光** — 材質預設或自訂材質，攝影棚燈光以及自訂的點光源、聚光燈、太陽光、環境光和天空光。 *Where:* 3D 圖層的 Properties. *Since:* 2.385.0
- **3D 工具列** — 控制項、吸附、檢視、旋轉、重設、材質、燈光、關鍵影格和烘焙。 *Where:* 畫布頂部. *Since:* 2.386.0
- **為合成而烘焙** — 3D 圖層會自動烘焙為透明影片。 *Where:* Compile
- **用 Blender 渲染** — 合成時由 Blender 渲染 3D 圖層。 *Where:* 3D 圖層的 Properties. *Since:* 2.385.0
- **🕺 從影片取得動作（FlowHMR）** — 把影片中的人物捕捉為 3D 動作：帶動畫的骨架（.fbx）和 SMPL-H（.npz）存入專案的 models3d，可用於時間軸的 3D 圖層、Blender、Daz 和 Unreal；支援移動或固定鏡頭。僅限非商業用途（SMPL-H 人體模型以及 Meta 的 SAM 3D Body / VGGT-Omega 授權）。 *Where:* 預覽列的 🕺 動作，以及 Settings > Add-ons > FlowHMR 動作捕捉。 *Since:* 2.730.0
- **🕺 時間軸動作捕捉（RGB MoCap）** — 設定 ▸ 附加元件 安裝 RGB MoCap（Windows）；時間軸的 🕺 動捕 為它準備片段、開啟它，並把它的 FBX / BVH 作為播放動畫的 🕺 3D 圖層帶回來 *Since:* 2.869.0

### 標尺、參考線與網格

- **標尺與參考線** — 以畫面像素為單位的標尺；可拖出參考線、移動參考線或輸入其位置。 *Where:* 時間軸選單列. *Since:* 2.446.0
- **吸附** — 移動的圖層會吸附到參考線、畫面的邊緣和中心以及網格。 *Where:* 預覽畫布. *Since:* 2.446.0
- **網格** — 覆蓋在預覽畫布上的網格，有自己的設定。 *Where:* 時間軸選單列. *Since:* 2.445.0
- **網格與參考線設定** — 間距、主網格線、線或點、顏色和吸附距離。 *Where:* Timeline settings. *Since:* 2.445.0

### 文字與範本

- **文字效果預設** — 輸入時即時繪製的多層 3D 文字效果；可從 PSD 匯入你自己的效果。 *Where:* 文字圖層的 Properties. *Since:* 2.411.0
- **動畫文字、路徑文字和 3D 文字上的預設** — 帶預設的文字在使用 ✨ Text Animators 和 〰 On a path 時保留預設；3D 文字將預設用作正面（側面使用其顏色）。 *Where:* 文字的 Properties，3D 文字的 Properties. *Since:* 2.607.0
- **使用你的預設新建文字** — T 工具新建的文字預設使用上次選擇的預設；未選取任何內容時 = Properties ▸ New text ▸ Preset。 *Where:* 時間軸. *Since:* 2.607.0
- **從 zip 匯入文字效果** — 一個包含 PSD 文字效果的 zip（效果包）可一次性將其中每個效果安裝為預設，並附帶其中的字型；也可以一次選擇多個 PSD。 *Where:* 文字圖層的 Properties / 影像編輯器的 Type 工具 ▸ Presets ▾ ＋ Import PSD text effects or a zip…. *Since:* 2.617.0
- **形狀圖層中的文字** — 文字拉伸以填滿形狀圖層的輪廓，或在其中排布（Fit），放置在形狀上；跟隨動畫形狀變化。 *Where:* 文字的 Properties ▸ 🔤 In a shape. *Since:* 2.608.0
- **🔤 文字圖層增強** — 選取文字圖層時，在畫布任何位置按右鍵都會開啟該圖層自己的選單（✎ 編輯文字、點陣化、形狀／3D、字符、字元樣式及圖層項目）；頂部列新增 ☐ 隱藏路徑；內容面板新增字距微調（度量／視覺／0）、字距、行距、水平對齊（左／置中／右／齊行）和垂直對齊（頂端／置中／底端 - 在段落框內或以錨點為準，文字位置不變）；路徑文字新增 ☐ 路徑另一側 和 ☐ 鏡像（文字留在原側，鏡像顯示）
- **🅰 形狀圖層的文字填充** — 用一行行文字填充形狀（字型、字號、顏色、角度）。 *Where:* 形狀圖層的 Properties ▸ ◆ Shape. *Since:* 2.608.0
- **任意圖層上的變形預設** — 16 種預設（Arc … Twist、Wedge），以可編輯的 ⌗ 網格形式提供，可用 📌 拖曳。 *Where:* Properties ▸ 📌 Warp ▸ ⌇ Preset. *Since:* 2.608.0
- **動態圖形範本** — 下方三分之一字幕條、標題卡、片尾卡和角標，以及 3.36.0 新增的 12 個（Headline slam、Quote card、Chapter title、Subscribe call-out、Social handle、Location stamp、Big number stat、Credits roll、Split title、Breaking news、Countdown 3-2-1、Minimal caption），也可儲存自己的範本。 *Where:* 時間軸選單列. *Since:* 2.417.0

### 時間軸上的工具與 CAD 工具列

- **工具與屬性面板** — 畫布工具和所選圖層的設定位於單獨的面板中，可停靠在畫布旁邊或浮動。 *Where:* 按鍵 1. *Since:* 2.385.0
- **時間軸的 CAD 工具列** — 預覽行上方的功能區，帶有 Create、3D、Sketch、Solid 和 Unreal 分頁（參見“CAD 與 3D”）。3.88.0：+ Vanishing Point（此影格 / 空白圖片、所有模式、預設、擷取、網格到圖層、套用）和 Text & Path（時間軸的文字 / 3D 文字 / 路徑；影像編輯器的 3 種文字工具、新增文字到路徑、環繞、9 種鋼筆工具、全部顯示 / 隱藏路徑）- 在影像編輯器中開啟播放頭處的影格。 *Where:* 時間軸. *Since:* 2.470.0
- **時間軸設定** — 微移、歌曲時間、卡拉 OK 樣式和網格。 *Where:* 時間軸選單列右側的設定按鈕. *Since:* 2.376.0
- **時間軸的科技感外觀** — 把 Edit Booth 標籤的風格用在時間軸面板上：深色面板、發光的 EDIT / LAYERS 標籤、液晶風格的時間讀數、帶有圖層顏色名稱條和光暈的深色玻璃片段，以及隨縮放變化的時間格線；🧰 工具與屬性也一樣。沒有任何東西移動——只改變顏色、光和字體。一鍵即可回到經典外觀。*位置：* ⚙ 時間軸設定 ▸ Look。*版本：* 2.968.0
- **🎛 時間軸的控制台** — 圖層旁邊的硬體風格控制器，每個部件都能用：液晶時間碼、走帶按鍵、JOG 飛梭輪（一格一幀）和 SHUTTLE 外圈（按住時以 1x～8x 前後播放，放開即停止）、ZOOM 與 SPEED 滾輪，以及所選圖層的 OPACITY / FADE IN / FADE OUT 旋鈕和 VOLUME 推桿。面板較矮時分成幾欄，沒有空間時自動讓開。*位置：* 時間軸面板 - 圖層左邊緣的 DECK 標籤。*版本：* 2.969.0
- **螢幕：主螢幕與附加螢幕** — 時間軸的預覽重新始終可見（不會再被擠沒），旁邊可以加入附加螢幕，每個螢幕與主螢幕（最終畫面）同步播放你選擇的一個圖層。右鍵螢幕 ▸ ⇄ 與主螢幕互換：該圖層佔滿大預覽，主螢幕在這個螢幕上播放；用標記或選單即可換回。最多 8 個，把欄拉寬後並排顯示。匯出始終使用完整畫面。*位置：* 時間軸面板 - 預覽旁的 SCREENS。*版本：* 2.970.0

## 影像編輯器

一款分層影像編輯器，具備選取範圍、修飾、智慧物件、文字、向量繪圖、尺寸標註、CAD 草圖和 AI 功能，全部在本機執行。

### 佈局、文件與面板

- **選單列、選項欄和工具列** — File、Edit、Image、Layer、Select、Filter、View、Window 和 Help，每一項都有其常用快捷鍵；選項欄顯示目前工具的設定。 *Where:* Image editor 面板。 *Since:* 2.389.0
- **工具組** — 組內還有其他工具時，可按 Shift 加該工具的快捷鍵迴圈切換，或通過右鍵點選、長按開啟。 *Where:* 工具列
- **命令面板** — 輸入命令的一部分，然後按 Enter。 *Where:* Ctrl+K
- **快捷鍵清單** — 所有按鍵集中在一個清單中。 *Where:* Help > Keyboard Shortcuts
- **全螢幕** — 編輯器填滿 bitGen 自身各欄之間的空間；其狀態行移入 bitGen 的狀態列。 *Where:* F 鍵或全螢幕按鈕。 *Since:* 2.393.0
- **顯示或隱藏面板** — Tab 隱藏所有面板，Shift+Tab 只隱藏面板組。 *Where:* 影像編輯器
- **文件** — 每次 New 或 Open 都會生成一個獨立文件，擁有各自的圖層、復原記錄、選取範圍、路徑、通道和縮放。 *Where:* 影像編輯器。 *Since:* 2.430.0
- **分頁與浮動視窗** — 第一個文件以分頁形式停靠，之後的文件在各自的視窗中浮動；可在兩者之間拖曳。 *Where:* 文件分頁。 *Since:* 2.430.0
- **關閉與排列文件** — Close 和 Close All 會詢問如何處理未儲存的更改；平鋪、層疊、合併為分頁、下一個和上一個文件。 *Where:* File 和 Window > Arrange。 *Since:* 2.430.0
- **面板組** — Color 和 Swatches；Properties、Adjustments、AI 和 Control；Layers、Paths、Channels、History、Actions 和 Comps；另有 Character、Paragraph、Sketch、3D、Body 和 Unreal 分頁。 *Where:* 右側欄
- **浮動面板組** — 每個標籤組都可通過其浮動按鈕浮動，並可停靠回側欄。 *Where:* 各組的分頁。 *Since:* 2.438.0
- **側欄本身就是面板** — 將浮動組放到另一個組的上方或下方（橙色線條指示放置位置）；側欄寬度可在 200 到 640 px 之間拖曳調整。 *Where:* 右側欄。 *Since:* 2.454.0
- **編輯器中的命名面板** — 將浮動組作為分頁停靠到你命名的面板中。 *Where:* Window > New Docker。 *Since:* 2.438.0
- **屬性欄** — 所選圖層的 X、Y、W 和 H，帶比例鎖定；矩形的圓角半徑；向量形狀的輪廓寬度和線型。 *Where:* 選項欄下方。 *Since:* 2.439.0
- **歷史記錄** — 最近 80 步；點選其中一步即可後退或前進到該步。 *Where:* History 面板
- **編輯器設定** — AI 結果、上下文、羽化、百萬像素、Apply 的作用、外觀、標尺、面板和選項欄。 *Where:* 設定按鈕，或 Edit > Preferences（Ctrl+,）。 *Since:* 2.444.0
- **Shift+右鍵點選退出 全螢幕模式** — 在影像編輯器僅顯示畫布的 全螢幕模式中，在任意位置 Shift+右鍵點選即可退出（不彈出右鍵選單）；Ctrl+Esc / Ctrl+Shift+F 仍然有效。 *Where:* 影像編輯器 ▸ 🎨 Full Screen。 *Since:* 2.637.0
- **🎨 全螢幕模式（影像編輯器）** — 只顯示畫布，全螢幕且無邊框；Alt+P 在指標處開啟調色盤（方形色域 + 色相條、色塊、最近使用），Alt+G 開啟 Layers 面板 + ⏳ Pending，Ctrl+P 開啟提示詞面板（從目前所在圖層生成），Ctrl+B 開啟畫筆（預設、大小、不透明度、流量），Ctrl+Esc（或 Ctrl+Shift+F）返回。 *Where:* Image editor ▸ 🎨 Full Screen（緊接在選單之後）/ View ▸ Full Screen。 *Since:* 2.588.0 (2.590.0 起命名為 Full Screen)
- **影像編輯器的每個分頁都是面板** — 將分頁拖出 = 浮動；拖到另一個面板上 = 成為其分頁；拖到面板欄邊緣 = 在該處成為獨立面板；⠿ 可拖曳整個面板；佈局會被保留；Window ▸ Show All Dockers / Reset Docker Tabs。 *Where:* 影像編輯器的各面板。 *Since:* 2.590.0
- **右鍵：Copy、Paste 和 Full Screen** — 影像編輯器的畫布選單有 Copy 和 Paste（新圖層）以及 🎨 Full Screen；在 Full Screen 中有 Show Layers + ⏳ Pending、🟧 Blender Scene（開啟 / 關閉場景工具）、✨ Prompt（把提示詞停靠窗帶到前面）和 Exit Full Screen。*Where:* 影像編輯器 ▸ 右鍵點選畫布。*Since:* 2.809.0
- **📝 ✒ 🖼 🌐 影像編輯器頂部條上的四種檢視** — WP 檢視（頁面上下排列，寫作功能區：開始、插入、佈局、郵件、審閱、匯出）、向量檢視（調色盤、泊塢窗、標尺）、影像檢視（工具、顏色、屬性、圖層）和網頁檢視（每頁即一個網頁：新網站、＋ 網頁、建網站、快速預覽、在編輯器內按桌面 / 平板 / 手機寬度預覽）；也在視窗 ▸ 工作區中。*Where:* 影像編輯器。*Since:* 2.844.0
- **⟷ 縮放到頁面寬度** — 頁面寬度填滿影像編輯器的畫布（為標尺留出空間），檢視頂部的那一行保持不動；在縮放工具的設定、頂部條、檢視 ▸ 頁面寬度、Shift+Ctrl+0 和 WP 檢視的佈局功能區中。*Where:* 影像編輯器。*Since:* 2.845.0
- **📄 頁面屬性** — 頁面的範本（內建的文件、小冊子、傳單、海報、名片、摺頁、桌面 / 平板 / 手機網頁、社交帖子、幻燈片，或在所有專案中可用的你自己的範本）、以 mm 或 px 計的尺寸、方向、dpi，以及以 mm 計的頁邊距（顯示為不列印的虛線，可讓 WP 圖層適應頁邊距），可用於此頁或所有頁面。*Where:* 影像編輯器（檔案、右鍵、WP / 網頁功能區）。*Since:* 2.846.0
- **🧲 吸附按鈕和吸附到 WP 框** — 🧲 吸附、┼ 參考線、◰ 物件、▤ WP 框和頁邊距作為頂部工具條上的開關按鈕；移動、變換和繪製都會吸附（Ctrl = 自由）。*Where:* 影像編輯器的頂部工具條、檢視 ▸ 吸附到。*Since:* 2.847.0
- **⟷ 不含頁邊距的頁寬** — ⟷ 頁寬旁邊的 ▯ 開關：關 = 頁邊距之間的區域填滿檢視。*Where:* 影像編輯器（頂部工具條、縮放工具選項、檢視選單）。*Since:* 2.847.0
- **影像編輯器的圖示工具列和 🔍 列印預覽** — 新建、開啟、儲存、另存新檔、列印、列印預覽、復原、重做、剪下、複製、貼上和 ✨ 建立以圖示放在選單下方；列印預覽按實際尺寸顯示每一頁，並作為一個任務列印全部頁面。*Where:* 影像編輯器，檔案 ▸ 🔍 列印預覽（Ctrl+F2）。*Since:* 2.849.0

### 圖層

- **像素、填充、文字和形狀圖層** — 純色或漸層填充、可編輯的文字和形狀。 *Where:* Layers 面板
- **調整圖層** — 16 種（Brightness/Contrast、Levels、Curves、Exposure、Vibrance、Hue/Saturation、Color Balance、Black & White、Photo Filter、Channel Mixer、Color Lookup、Gradient Map、Selective Color、Invert、Posterize、Threshold），在 Properties 中即時調整。 *Where:* Adjustments 面板
- **組** — Ctrl+G 編組，Shift+Ctrl+G 取消編組；Pass Through 讓組內的調整作用於其下方的圖層。 *Where:* Layers 面板
- **圖層遮罩** — 在遮罩上繪畫，Alt+點選檢視遮罩，Shift+點選停用遮罩，Ctrl+點選將其載入為選取範圍；密度、羽化、反相、應用。 *Where:* Layers 面板
- **剪貼遮罩** — 圖層只在下方圖層有像素的地方顯示。 *Where:* Alt+Ctrl+G
- **填充不透明度、鎖定和標籤** — 填充不透明度只減淡像素，不影響圖層樣式；可鎖定透明度、像素、位置或全部；可從右鍵選單設定顏色標籤。 *Where:* Layers 面板
- **排列與合併** — 上下移動圖層、Merge Down、Merge Visible、Flatten Image、Rasterize。 *Where:* Layer 選單
- **圖層複合** — 儲存圖層的可見性、位置和外觀，可在各複合之間切換、更新某個複合，或回到上一次的文件狀態。 *Where:* Window > Layer Comps。 *Since:* 2.434.0
- **刪除圖層** — Del 刪除目前圖層（有選取範圍時則清除選取範圍內容）；Shift+Del 始終刪除圖層。 *Where:* 影像編輯器。 *Since:* 2.451.0
- **無工具** — Esc 放下工具（不選任何工具）；點選選取一個物件，按住 Shift 或 Ctrl 點選可追加選擇。 *Where:* 影像編輯器，Esc。 *Since:* 2.474.0
- **選擇框** — 在無工具狀態下拖出虛線框：從左向右拖曳選取完全位於框內的圖層，從右向左拖曳選取與框接觸的圖層；按住 Shift 可追加。 *Where:* 無工具狀態下的畫布。 *Since:* 2.474.0
- **同時操作多個圖層** — Shift+點選選取兩個圖層之間的所有圖層，Ctrl+點選新增或移除單個圖層；Move 工具可一起移動它們，Del 將它們全部刪除。 *Where:* Layers 面板。 *Since:* 2.474.0
- **將選取的圖層編組和刪除** — 選取多個圖層時，Ctrl+G 將它們放入一個組（對單個組按 Ctrl+G 則取消編組），🗑 按鈕將它們全部刪除。 *Where:* Layers 面板。 *Since:* 2.547.0
- **拖入為圖層或新文件** — 將圖片拖放到已開啟的畫布上時會詢問：作為圖層新增，還是作為新文件開啟。 *Where:* 影像編輯器的畫布。 *Since:* 2.549.0
- **帶斜切的變換；粘貼後移動** — Ctrl+T（或 Move 工具選項欄上的 ⤡ Transform）可縮放、旋轉和斜切（Ctrl + 拖曳邊緣）；Paste 會取消選取範圍，以便 Move 工具移動貼上進來的圖層。 *Where:* 影像編輯器。 *Since:* 2.550.0
- **用中間控點斜切** — Free Transform 的中間控點可斜切圖層（顯示斜切游標），按住 Shift / Alt 拖曳中間控點則為拉伸。 *Where:* 影像編輯器，Ctrl+T。 *Since:* 2.551.0

### 選取範圍

- **選框、套索與魔術棒** — Shift 新增，Alt 減去，Shift+Alt 取交集；羽化會柔化下一個選取範圍。*Where:* M、L、W
- **Select 選單** — All、Deselect、Reselect、Inverse、Color Range、Modify（Border、Smooth、Expand、Contract、Feather），以及載入圖層的透明度或遮罩。*Where:* Select 選單
- **快速遮罩** — 選取範圍以紅色顯示；繪畫即可新增，擦除即可移除。*Where:* Q
- **Segment Anything** — 點選某個物體即可選取它，按住 Shift 點選可選取更多，也可拖出一個框；一次性安裝後在本機執行。*Where:* Object Selection 工具（W）。*Since:* 2.390.0
- **選擇主體** — 一步選取畫面的主要主體：使用內建方式（無需下載）或 AI 去背（在本機執行的 BiRefNet）。*Where:* Select > Subject，Subject Settings。*Since:* 2.488.0
- **移除背景** — 將主體放入圖層遮罩，隱藏背景。*Where:* Layer > Remove Background。*Since:* 2.488.0
- **按文字查詢** — 輸入要選擇的內容（"the person's head"、"dog, car"），然後將其選取或做成遮罩。*Where:* Object Selection 選項欄，Select > Subject。*Since:* 2.390.0
- **分割圖層** — 將圖層拆分為各個組成部分，每個部分各佔一個圖層，並放在一個組中。*Where:* Layer > Segment Layer。*Since:* 2.390.0
- **選擇並遮住** — 一個專用工作區，提供 Quick Selection、Refine Edge 和 Brush 工具，多種檢視，邊緣半徑、平滑、羽化、對比度、移動邊緣、淨化顏色，並可輸出為選取範圍、遮罩或新圖層。*Where:* Select > Select and Mask（Alt+Ctrl+R）。*Since:* 2.423.0
- **磁性套索** — 沿邊緣移動時，線條會自動吸附到邊緣上。*Where:* L。*Since:* 2.423.0
- **快速選擇** — 塗抹時選取範圍會自動擴充功能到邊緣，支援 Auto-Enhance。*Where:* W。*Since:* 2.423.0
- **選擇天空** — 選取延伸到畫面頂邊的天空，沿天際線柔和過渡。*Where:* Select > Sky。*Since:* 2.423.0
- **儲存的選取範圍** — 將選取範圍存入 Alpha 通道，之後可再次載入。*Where:* Select > Save Selection，Load Selection。*Since:* 2.423.0
- **遮罩疊加** — 繪製遮罩時，被遮罩隱藏的部分顯示為紅色，也可設為始終顯示。*Where:* View > Mask Overlay。*Since:* 2.391.0

### 繪畫與修飾

- **畫筆與鉛筆** — 20 種畫筆預設（另有你自己的預設和匯入的 .abr 畫筆），數字鍵調整不透明度，筆壓控制大小和流量；另有硬邊鉛筆。*Where:* B
- **畫筆設定** — 筆尖角度、圓度和翻轉；形狀動態、散佈、紋理、雙重畫筆、顏色動態、傳遞和平滑，按預設分別儲存。*Where:* Brush 分頁。*Since:* 2.484.0
- **畫筆預設與 .abr 畫筆** — 將目前畫筆另存新檔你自己的預設（brushes/<name>.json），並匯入 .abr 畫筆檔案中的取樣畫筆。*Where:* Brush 分頁。*Since:* 2.484.0
- **仿製圖章與歷史記錄畫筆** — 從源點仿製；將圖層繪製回剛開啟時的狀態。*Where:* S 和 Y
- **橡皮擦、減淡、加深、海綿、模糊、銳化、塗抹** — 經典的修飾畫筆。*Where:* E、O 和 R
- **汙點修復** — 內容識別或近似匹配，從汙點周圍取樣填充。*Where:* J。*Since:* 2.423.0
- **修復畫筆** — 複製的內容會自動採用落點處的顏色和光照。*Where:* J。*Since:* 2.423.0
- **修補** — 將選取範圍拖到乾淨的紋理上；Normal 模式提供 Transparent 和 Diffusion，Content-Aware 模式提供 Structure 和 Color。*Where:* J。*Since:* 2.423.0
- **內容識別移動** — 移動或複製某個物體，其原位置會被自動填充，可設定 Structure 和 Color。*Where:* J。*Since:* 2.423.0
- **紅眼** — 點選紅色瞳孔即可。*Where:* J。*Since:* 2.423.0
- **內容識別填充** — 用畫面其餘部分填充選取範圍，不使用 AI。*Where:* Edit > Content-Aware Fill，Edit > Fill。*Since:* 2.423.0
- **內容識別填充工作區** — 選擇取樣區域（自動、矩形或手繪），檢視即時預覽，設定顏色適應和輸出圖層。*Where:* Edit > Content-Aware Fill。*Since:* 2.448.0
- **混合器畫筆** — 塗抹時顏料會沾取畫布上的顏色。*Where:* B。*Since:* 2.423.0
- **🦋 對稱繪畫和 ◧ 快速比較** — 筆刷、鉛筆和橡皮擦在繪畫時同時畫出鏡像：垂直、水平、兩者、放射（2 到 12 份）或曼陀羅，圍繞畫面中心或你設定的中心，屬於同一筆畫（一次復原）；快速比較用可拖動的分隔線（左右 / 上下）並排顯示編輯前和編輯後的畫面，顯示時可繼續編輯。 *Where:* 筆刷選項列 ▸ 🦋；View ▸ ◧ Quick Compare（Alt+Ctrl+Q）。 *Since:* 3.44.0
- **☼ 光線、◇ 清晰度、◌ 去霧、⁘ 底片顆粒和 🎯 調整顏色 調整圖層** — 相片沖印中的光線、局部對比、霧霾和顆粒控制，各自成為獨立的調整圖層（非破壞性，帶遮色片、不透明度和混合模式），也是 影像 ▸ 調整 中的指令；調整顏色可改變一種顏色的色相、飽和度和明度，🎯 在畫布上調整顏色 讓你在圖片上點選一種顏色並左右拖曳即可改變它（Ctrl 調色相，Shift 調明度）
- **🔤 文字工具組** — 在所有文字圖層中尋找和取代文字（區分大小寫、全字相符、全部取代只需一次復原，逐字樣式保留）；字符面板（標點、符號、箭頭、貨幣、數學、帶重音的拉丁字母、希臘字母、框線、最近使用）把字元插入游標處；拷貝／貼上字元樣式；貼上預留位置文字；以及輸入時的拼字檢查，按右鍵可取得系統字典的建議
- **✨ 比對字型** — 用選取範圍框住圖片中的文字：與這台電腦上的所有字型比較（輸入文字時依單字形狀，否則逐個字母；也比較粗體和斜體），依相似度排列的清單，每種字型寫出這些文字；✔ 使用：設定所選文字圖層的字型，或在文字位置新增文字圖層（文字、字型、顏色和大小）。*Where:* Layer > Type: ✨ Match Font。*Since:* 3.89.0
- **影像編輯器中的 🧹 圖層清理、☁ 天空取代、⏫ 放大和 🔏 內容憑證** — 圖層清理刪除空圖層，並依內容為仍叫「圖層 3」的圖層命名（文字圖層用其文字，圖片用本機視覺模型）；天空取代找到天空並換成內建天空或你自己的圖片，可調邊緣移動／淡化、亮度、色溫、縮放和前景光照，在畫布上即時顯示，結果是帶遮色片、可修改的天空圖層；放大把圖片送到應用程式內建的放大器，完成後開啟放大後的圖片；帶內容憑證轉存會在 PNG 或 JPEG 中簽入 C2PA 記錄（由 bitGen Studio 製作、編輯，依你的選擇標示 AI）
- **動態文字** — 在內容中勾選 ☐ 動態文字，段落文字會自動調整大小以填滿文字框：字越多越小，框越大字越大
- **🩹 移除工具和 ✨ 尋找干擾物** — 用筆刷塗過即可去除：✨ AI（編輯／修補模型）或 ⚡ 快速（本機立即完成），連陰影一起（陰影／倒影一併去除），多筆後再 ✓ 移除，結果放在目前圖層或新圖層；✨ 尋找干擾物依文字（Segment Anything）找出人物、電線和纜線、文字和招牌、汽車或垃圾並一起移除。全螢幕時按 Tab 返回一般模式，Shift+Tab 同時顯示／隱藏工具箱和面板
- **✨ 協調** — 貼上的人物或物體一步融入場景的光線和顏色：由下方場景決定亮度、對比度和色偏，光線來的一側（自動找出或指定角度）更亮，腳下的地面落下一個柔和的陰影（獨立的圖層）；數量、光線、顏色、明暗以及陰影的不透明度、長度、柔和度皆可即時調整；新圖層（隱藏原圖層）或取代，並可選 ✨ AI 處理。現在每次等待都會顯示旋轉的活動提示——較慢的操作、正在等待的算圖、大圖上的繁重處理。*位置：* 圖層 ▸ ✨ 協調…、圖層右鍵選單、屬性。*始於：* 3.51.0
- **✨ 重新打光和光線圖層的 AI 功能** — 在完成的圖片上加入最多四盞燈並隨意拖曳：由圖片本身的形狀（本機執行的 ✨ AI 深度——只在選用時下載——或由亮度得出的 ⚡ 快速）決定光落在哪裡，可調顏色、亮度、高度、照射範圍、光澤、投影，並可調暗圖片原有的光；☼ 光線調整圖層新增 ✨ 自動（依下方圖片或遮色片顯示的部分設定六個滑桿）和 ✨ 主體 / ✨ 背景（用選取主體產生遮色片），圖層 ▸ ✨ 照亮主體… 一步完成兩者。*位置：* 影像 ▸ ✨ 重新打光…、光線圖層的屬性。*始於：* 3.52.0
- **✨ 重繪風格、✨ 重新構圖、✨ 選取人物和細節** — 重繪風格以十二種風格之一或你自己的描述重新繪製整張圖片（或選取範圍），強度滑桿從輕微到完全轉換，並可保持構圖；重新構圖把圖片改成另一種比例（1:1、4:5、9:16、16:9 …）而不裁掉任何內容——版面擴大，新空間畫上延續的場景；選取人物和細節依文字找出整個人或只是臉、頭髮、皮膚、眼睛、嘴、上衣、下著、鞋或配件並選取，也可把每個部分存成獨立的色版。*位置：* 影像 ▸ ✨ 重繪風格… / ✨ 重新構圖…、選取 ▸ ✨ 人物和細節…。*始於：* 3.53.0
- **神經濾鏡** — 濾鏡 ▸ 神經：JPEG 清理（平滑高壓縮 JPEG 的區塊邊緣和邊緣雜點，減輕色塊）、相片修復（填補灰塵和刮痕，恢復褪色的階調和顏色，去顆粒並銳利化）和皮膚平滑（只處理膚色，保留質感）直接作用於像素，即時生效；✨ 上色（自然色或年代色，可用文字指定）和 ✨ 智慧肖像（表情、年齡、轉頭、視線、光線、頭髮皆為滑桿）使用你的編輯模型；✨ 景深模糊讓點擊處保持清晰，其餘依距離模糊（AI 深度只在選用時下載，或用快速）。*位置：* 濾鏡 ▸ 神經。*始於：* 3.54.0
- **✨ 編輯器助手和 ✏ 視覺標註** — 用自己的話說出想要的效果（「暖一點、亮一點」「把背景模糊」「去掉這個」），本機的 LLM 會從編輯器自己的濾鏡、調整、選取、✨ AI 執行和選單命令中安排步驟並執行，每一步都可單獨復原（↶ 全部復原可撤回整個請求，或先查看計畫再 ▶ 執行）；🖊 標註可在圖片上畫出要修改的地方——「這個」「這裡」指的就是標註。*位置：* 編輯 ▸ ✨ 助手…、快速列的 ✨ 輸入框、命令面板（Ctrl+K 後按 Ctrl+Enter）。*始於：* 3.55.0
- **色彩管理** — 每個文件都有色彩描述檔：開啟的圖片（PNG、JPEG、WebP）中內嵌的描述檔可保留或轉換，顏色設定可選工作空間（sRGB、Display P3、ClayRGB（1998 廣色域）、ProPhoto RGB、Rec. 2020），指定描述檔改變數值的意義，轉換為描述檔在新空間中保持外觀；其他空間的文件在螢幕上正確顯示，✨ AI 一律看到 sRGB，匯出的 PNG / JPEG 帶有描述檔。*位置：* 編輯 ▸ 顏色設定…（Shift+Ctrl+K）、指定描述檔…、轉換為描述檔…。*始於：* 3.56.0
- **📷 相機 RAW 檔案** — 檔案 ▸ 開啟（或置入為圖層，或拖放到圖片上）可接受相機 RAW 檔案——CR2、CR3、NEF、ARW、DNG、RAF、ORF、RW2、PEF 以及 LibRaw 能讀取的其他格式——並開啟 📷 Camera Raw：先立即顯示相機自帶的預覽，之後每次調整都從 RAW 資料重新沖印。白平衡可選拍攝時設定、自動、光源名稱（日光、陰天、陰影、鎢絲燈、螢光燈、閃光燈）或自訂色溫 + 色調，也可 🎯 點選畫面中的灰色；曝光與自動亮度；亮部復原與柔和亮部；降噪；去馬賽克；色彩空間（預設為工作空間，文件取得該描述檔）。所見即所開。LibRaw 在本機執行，第一次開啟 RAW 檔案時下載（約 60 MB）。*位置：* 檔案 ▸ 開啟…、檔案 ▸ 📷 開啟相機 RAW…。*始於：* 3.57.0
- **每通道 16 位元** — 影像 ▸ 模式 ▸ 16 Bits/Channel 每通道保留 65,536 階：色階、曲線、曝光、光線等顏色調整（選單、Ctrl+F、動作、助理、選取範圍內亦可）以 16 位元計算，大幅調色也不會出現色帶；其他工具以 8 位元運作，16 位元像素隨之更新；復原可取回精確的 16 位元數值；16 位元 PNG 以 16 位元文件開啟，📷 Camera Raw 以 16 位元開啟 RAW，檔案 ▸ Export 16-bit PNG 帶色彩描述檔寫出 16 位元。*位置：* 影像 ▸ 模式 ▸ 16 Bits/Channel、檔案 ▸ Export 16-bit PNG…。*始於：* 3.58.0
- **16 位元濾鏡** — 在 16 位元文件中，高斯模糊、動態模糊、遮色片銳利化調整、增加雜訊、馬賽克、浮雕、尋找邊緣和暈影也在 16 位元像素上計算，平滑漸層模糊後依然平滑。*位置：* 濾鏡。*始於：* 3.59.0
- **16 位元 TIFF、.bgi 與幾乎所有濾鏡** — 檔案 ▸ Export 16-bit TIFF…（Deflate，帶色彩描述檔）；檔案 ▸ 開啟 可讀取 TIFF（8 或 16 位元）；儲存專案（.bgi）時 16 位元文件保持 16 位元；約 90 個濾鏡和調整以 16 位元運作（中間值類、硬邊素描類以及方框 / 景色 / 光圈模糊除外）。*位置：* 檔案 ▸ Export 16-bit TIFF…、檔案 ▸ 開啟、濾鏡。*始於：* 3.60.0
- **16 位元繪畫** — 在 16 位元文件中，筆刷、鉛筆和橡皮擦（正常模式）以 16 位元繪製筆觸，柔邊或半透明筆觸疊在漸層上依然平滑；復原可取回精確的 16 位元數值。*位置：* B、N、E。*始於：* 3.61.0
- **16 位元修飾工具** — 在 16 位元文件中，加亮、加深、海綿、模糊、銳利化和指尖工具會保留所處理像素的中間色階（加亮後的天空依然平滑），複製圖層也保留 16 位元。*位置：* O、R、修飾工具。*始於：* 3.62.0
- **16 位元合併** — 在 16 位元文件中，向下合併、合併可見圖層和影像平面化以 16 位元合成（向下合併的調整圖層依然平滑）；復原和重做保留 16 位元數值。*位置：* 圖層 ▸ 向下合併（Ctrl+E）、合併可見圖層、影像平面化。*始於：* 3.63.0
- **16 位元仿製印章** — 在 16 位元文件中，仿製印章（取樣目前圖層）複製來源的 16 位元數值，修復筆刷和步驟記錄筆刷也保留中間色階。*位置：* S、J、Y。*始於：* 3.64.0
- **16 位元混合模式筆觸與 16 位元 PSD** — 在 16 位元文件中，色彩增值、濾色、覆蓋、變暗、變亮、加亮顏色 / 加深顏色、實光 / 柔光、差異化和排除模式的筆刷筆觸也以 16 位元繪製；檔案 ▸ 開啟 PSD 將 16 位元 PSD 作為 16 位元文件開啟（另存為 PSD 寫出 8 位元）。*位置：* 筆刷的混合模式、檔案 ▸ 開啟 PSD。*始於：* 3.65.0
- **筆刷模式、色相 / 飽和度 / 顏色 / 明度的16位元筆觸、儲存16位元PSD** — 筆刷選項列新增「模式」（預設集本身的，或16種混合模式中的任一種；「顏色」改變顏色並保留明暗）；在16位元文件中，色相、飽和度、顏色與明度筆觸也以16位元繪製，「另存為PSD」寫出16位元PSD（像素圖層保留16位元數值，以及群組、遮色片、不透明度、混合模式與16位元合成影像；要保留圖層樣式與向量形狀，請取消勾選16位元）。*位置:* 筆刷 (B) ▸ 模式，檔案 ▸ 另存為PSD…。*版本:* 3.90.0
- **背景橡皮擦與魔術橡皮擦** — 擦除與畫筆下顏色相近的部分，或擦除整片同色區域。*Where:* E。*Since:* 2.423.0
- **漸層工具** — 線性、徑向、角度、對稱或菱形漸層。*Where:* G
- **油漆桶** — 用前景色、背景色或漸層填充，可設定容差、連續和所有圖層。*Where:* G，Shift+G。*Since:* 2.396.0
- **裁切** — 拖出一個框，選擇比例，按 Enter 裁切。*Where:* C
- **🖊 數位板（影像編輯器）** — 帶曲線的筆壓（預設或自訂）、最輕觸壓 / 滿壓力區間、你的筆所傳送的壓感級數、傾斜、橡皮擦端和側鍵；所有畫筆均支援壓力 → 大小 / 不透明度；7 種筆刷（G-pen、Mapping pen、Brush pen、Real pencil、Fineliner、Technical pen、Calligraphy）。 *Where:* Image editor ▸ 🖊 Pen 分頁（位於 🖌 Brush 旁）、Window ▸ Pen Tablet；畫筆預設 ▾。 *Since:* 2.570.0

### 變換與變形

- **自由變換** — 移動、縮放、旋轉，或直接輸入 X、Y、W、H 和角度。*Where:* Ctrl+T
- **斜切、扭曲、透視與變形** — 角點沿邊移動、任意移動、鏡像移動，或使用帶預設和彎曲度的變形網格。*Where:* Edit > Transform。*Since:* 2.422.0
- **變形網格與拆分線** — 從 3 x 3 到自訂網格；可交叉、垂直或水平拆分變形，以獲得更多控制點。*Where:* Edit > Transform > Warp。*Since:* 2.450.0
- **操控變形** — 放置圖釘並拖曳，自然地彎曲圖層。*Where:* Edit > Puppet Warp。*Since:* 2.422.0
- **圖釘深度與旋轉** — 決定摺疊處哪一部分位於上層；圖釘的旋轉可固定，也可保持自由。*Where:* Puppet Warp 選項欄。*Since:* 2.465.0
- **內容識別縮放** — 變窄或變寬時，人臉、物體和邊緣保持原有形狀；可保護選取範圍。*Where:* Edit > Content-Aware Scale（Alt+Shift+Ctrl+C）。*Since:* 2.422.0
- **液化** — 向前變形、重建、旋轉扭曲、褶皺、膨脹，以及凍結遮罩和解凍遮罩。*Where:* Filter > Liquify（Shift+Ctrl+X）。*Since:* 2.422.0
- **液化附加功能** — Smooth、Push Left，以及針對眼睛、鼻子、嘴巴和臉型的人臉識別滑塊。*Where:* Filter > Liquify。*Since:* 2.450.0
- **消失點** — 在圖片上繪製透視平面（四個角、網格、可拖曳角點）；把圖層的圖片按透視放到平面上並沿平面拖曳（越遠越小，裁切在平面內）；透視仿製印章（來源可在同一平面或另一平面）；結果放在新圖層上，平面隨文件保存。3.77.0：右鍵圖層 ▸ Filters ▸ Vanishing Point… 作用於該圖層（套用時畫到該圖層上）；平面數量不限；Ctrl+拖曳邊可撕出轉角處的新平面（相連的平面一起移動）；⌒ Curve 把平面彎成相連的條帶；放置的圖片可繞過轉角與曲面。3.78.0：預設（立方體、圓柱、球體），拖曳外框角或 Alt+拖曳縮放；放置模式下點擊圖層即可把該圖層放入透視並沿平面拖曳，套用時取代其像素。3.79.0：所選圖層立即顯示在網格上（同變形），Ctrl+拖曳沿平面移動。3.80.0：⬚ 選取框 - 平面上的矩形（可跨過折邊）；拖曳 = 沿平面移動其像素（原處依內容感知填滿），Alt+拖曳 = 複製，Ctrl+拖曳 = 用拖到處的內容填滿選取範圍；羽化、不透明度、修復 關 / 開 / 明度。3.81.0：網格上的文字或形狀可直接編輯（內容、字元面板或工具列的 ✎ 列 - 字型、大小、顏色、旋轉、文字 / 填色、筆畫）；按 Enter 套用；右鍵網格 ▸ ⤓ 擷取內容（平面展平到新圖層）。3.83.0：印章可跨過相連平面的折邊，修復 關 / 開 / 明度；🖌 透視筆刷（平面上的大小、硬度、不透明度、顏色，可跨折邊）。3.85.0：撕出的平面可設精確 ∠ 角度和深度（由父平面推算相機）；放置圖片的縮放 / 旋轉控點；📏 測量並設定比例（cm、m、mm、in、ft）；▦ 網格到圖層。3.86.0：移動工具也留在網格內（✋ 移動）；網格上不顯示圖層邊框，只有控點（角縮放、邊中點單向拉伸、中心移動、圓形旋轉）；按兩下網格上的文字編輯文字。3.87.0：大圖上約快一倍（只讀寫繪製的部分，筆劃之間保留來源，每格最多重繪一次）。*Where:* Filter > Vanishing Point (Alt+Ctrl+V)。*Since:* 3.68.0
- **旋轉物件** — 把圖層上的物件轉到新的視角：在物件上拖曳（左右轉、上下傾，按 Shift 滾轉）。⚡ 快速：立即產生 2.5D 浮雕（依輪廓鼓起、✨ AI 深度或平面；深度、透視、明暗）；🧊 3D 模型：用 Convert to 3D 產生模型（或從 models3d/ 選擇），可 360° 旋轉。結果放在原位置的新圖層上，原圖層隱藏；對旋轉後的圖層再次執行會依原角度開啟。*Where:* Layer > 🔄 Rotate Object…、圖層右鍵選單。*Since:* 3.69.0
- **移動工具控制柄** — 雙擊顯示縮放控制柄（無邊框，只有控制柄），再次點選顯示旋轉和斜切控制柄（2.819.0）；文字保持可編輯，形狀保持為向量。*Where:* V。*Since:* 2.452.0
- **變換選項** — 角度、旋轉 90 度、翻轉，以及以中心為基準的 W x H 百分比。*Where:* Move 工具的選項欄。*Since:* 2.452.0

### 智慧物件與智慧濾鏡

- **智慧物件** — 將圖層或組放入其中並保持可編輯；縮放、旋轉和變形都不會損失畫質。*Where:* Layer > Smart Objects。*Since:* 2.422.0
- **編輯內容** — 開啟內部內容，任意修改，所有副本都會隨之更新。*Where:* 雙擊縮圖。*Since:* 2.422.0
- **替換、匯出、轉換、柵格化** — 從檔案替換內容、匯出內容、將其轉換回圖層或普通像素；New Smart Object via Copy 可建立一個獨立的智慧物件。*Where:* Layer > Smart Objects。*Since:* 2.422.0
- **智慧濾鏡** — 對智慧物件應用的任何濾鏡或調整都會作為可重新編輯的濾鏡新增：開 / 關、設定、不透明度、順序。*Where:* 圖層下方的各行。*Since:* 2.422.0
- **濾鏡遮罩** — 通過繪製決定智慧濾鏡在哪些區域生效。*Where:* Smart Filters 行。*Since:* 2.422.0
- **智慧濾鏡混合模式** — 每個智慧濾鏡都有 24 種混合模式和單獨的不透明度。*Where:* 右鍵點選智慧濾鏡。*Since:* 2.434.0
- **連結的智慧物件** — 內容存放在專案連結資料夾中的一個檔案裡；修改該檔案，圖層隨之更新。*Where:* File > Place Linked。*Since:* 2.469.0
- **轉換、嵌入與重新連結** — 將嵌入的智慧物件轉換為連結物件，嵌入連結的智慧物件，或將其重新連結到另一個檔案；缺失的檔案會被標記出來。*Where:* Layer > Smart Objects。*Since:* 2.469.0

### 調整、濾鏡與圖層樣式

- **影像調整** — 全部 24 種調整直接應用於像素，另有 Auto Tone、Auto Contrast 和 Auto Color。*Where:* Image > Adjustments
- **陰影 / 高光與 HDR 色調** — 區域性色調：按數量、色調和半徑提亮陰影、保留高光；HDR 效果，可調邊緣光、灰度係數、曝光和細節。*Where:* Image > Adjustments。*Since:* 2.480.0
- **可選顏色** — 在九個顏色範圍內增減青色、洋紅、黃色和黑色，可選相對或絕對方式；也可作為調整圖層使用。*Where:* Image > Adjustments，Layer > New Adjustment Layer。*Since:* 2.480.0
- **替換顏色與匹配顏色** — 在畫面上拾取一種顏色並調整其色相、飽和度和明度；讓一個圖層採用另一個圖層、合併畫面或某個檔案的顏色。*Where:* Image > Adjustments。*Since:* 2.480.0
- **顏色查詢** — 3D LUT：來自共享 LUT 庫的時間軸調色效果和 .cube 檔案，按數量混合；也可作為調整圖層使用。*Where:* Image > Adjustments。*Since:* 2.480.0
- **應用影像** — 將另一個圖層、合併畫面或其中某個通道以 11 種模式混合到圖層上，可設定不透明度和反相。*Where:* Image > Apply Image。*Since:* 2.480.0
- **影像大小與畫布** — Image Size、帶錨點的 Canvas Size、旋轉、裁切到選取範圍以及裁切。*Where:* Image 選單
- **濾鏡** — 模糊、扭曲、雜色、像素化、渲染、銳化和風格化濾鏡，均可即時預覽；Ctrl+F 重複上一個濾鏡。*Where:* Filter 選單
- **鏡頭光暈、旋渦、投影、3D 擠出** — 點選畫面即可放置光暈或旋渦的中心。*Where:* Filter 選單。*Since:* 2.397.0
- **模糊組與模糊畫廊** — Surface、Smart 和 Lens Blur（深度、光圈葉片、散景高光）、Average；Field、Iris、Path 和 Spin Blur，點選即可放置中心。*Where:* Filter > Blur，Filter > Blur Gallery。*Since:* 2.481.0
- **雜色與智慧銳化** — Reduce Noise、Dust & Scratches、Despeckle；Smart Sharpen 可去除高斯模糊、鏡頭模糊或動感模糊，並可在陰影和高光中漸隱。*Where:* Filter > Noise，Filter > Sharpen。*Since:* 2.481.0
- **其他濾鏡** — High Pass、Minimum、Maximum、Offset、5 x 5 的 Custom 卷積核以及 HSB / HSL。*Where:* Filter > Other。*Since:* 2.481.0
- **扭曲組與像素化組** — Displace（以圖層作為置換圖）、Polar Coordinates、Pinch、ZigZag、Shear、Glass；Color Halftone、Crystallize、Pointillize、Facet、Fragment、Mezzotint。*Where:* Filter > Distort，Filter > Pixelate。*Since:* 2.481.0
- **光照效果與渲染組** — 聚光燈、點光源和無限光，可使用高度紋理；Fibers 和 Difference Clouds；Diffuse、Tiles 和 Trace Contour。*Where:* Filter > Render，Filter > Stylize。*Since:* 2.481.0
- **藝術效果、素描與紋理** — Cutout、Poster Edges、Watercolor、Dry Brush、Graphic Pen、Charcoal、Grain 和 Craquelure。*Where:* Filter > Artistic，Sketch，Texture。*Since:* 2.481.0
- **沖印濾鏡** — 照片沖印工具：白平衡、曝光、色調、紋理、清晰度、去朦朧、自然飽和度、色調曲線、八色混合器、黑白、顏色分級、銳化與降噪、光學、幾何、顆粒和暗角，提供預設並可儲存你自己的預設。*Where:* Filter > Develop Filter（Alt+Shift+Ctrl+A）。*Since:* 2.482.0
- **鏡頭校正** — 去除桶形或枕形畸變、色邊和暗角；藉助網格校正透視、角度和縮放；填充邊緣。*Where:* Filter > Lens Correction（Alt+Shift+Ctrl+R）。*Since:* 2.482.0
- **導航器、直方圖、資訊與註釋面板** — 小畫面上的檢視框；帶統計資料的通道直方圖；指標下的 RGB、HSB 和 CMYK 值及顏色取樣器；列出所有註釋。*Where:* Color 面板組，Window 選單。*Since:* 2.483.0
- **顏色取樣器、標尺、註釋與計數工具** — 最多十個取樣器，可拉直圖層或畫面的標尺，固定在畫面上的註釋，以及編號的計陣列。*Where:* Eyedropper 的工具組（I）。*Since:* 2.483.0
- **透視裁切** — 將四個角對準本應方正的物體；按 Enter 裁切並將整個畫面校正方正。*Where:* Crop 工具組（C）。*Since:* 2.483.0
- **擴大選取、選取相似、焦點區域、變換選取範圍、修邊** — 按顏色擴大或擴充功能選取範圍，選擇清晰的部分，移動 / 縮放 / 旋轉選取範圍；去邊並移除黑色或白色雜邊。*Where:* Select 和 Layer 選單。*Since:* 2.483.0
- **快速調整與濾鏡選單** — 作用於目前圖層；有選取範圍時僅作用於選取範圍內部。*Where:* 影像編輯器
- **圖層樣式** — 投影、內陰影、外發光和內發光、描邊、顏色疊加、漸層疊加和圖案疊加、斜面和浮雕、光澤；可複製和貼上樣式。*Where:* fx，或雙擊縮圖
- **樣式預設** — 一鍵應用 Gold、Chrome、Neon、Embossed、Glass、3D Pop、Retro、Fire、Ice 和 Letterpress。*Where:* Layer Style 對話方塊。*Since:* 2.397.0

### 文字

- **橫排文字、直排文字與路徑文字** — 字母沿繪製的線條排列；可移動起點或翻轉到另一側。*Where:* T，Shift+T。*Since:* 2.397.0
- **全部大寫、下劃線、刪除線、豎排** — Type 選項欄中的按鈕。*Where:* Type 選項欄。*Since:* 2.397.0
- **文字形狀與 3D** — 十一種變形、環繞圓形、沿路徑排列或擠出的 3D 字母，均保持可編輯。*Where:* Layer > Text Shape。*Since:* 2.397.0
- **字元面板** — 字型、字形、大小、行距、字距微調、字距調整、縮放、基線偏移、仿粗體和仿斜體、小型大寫字母、上標和下標。*Where:* Window > Character。*Since:* 2.426.0
- **段落面板** — 對齊、兩端對齊、縮排、段前和段後間距、連字。*Where:* Window > Paragraph。*Since:* 2.426.0
- **段落文字** — 用 Type 工具拖出一個框，文字會在框內自動換行；可在點文字和段落文字之間轉換。*Where:* T。*Since:* 2.426.0
- **字元樣式與段落樣式** — 新建、應用、清除覆蓋以及重新定義樣式。*Where:* Character 和 Paragraph 面板。*Since:* 2.426.0
- **按字元設定** — 輸入時選取部分字母，僅更改它們的字型、大小、顏色或任意 Character 設定。*Where:* Type 工具。*Since:* 2.449.0
- **OpenType 功能** — 連字、替代字、花飾字、序數、分數、數字樣式、小型大寫字母和樣式集，均來自字型本身的檔案。*Where:* Character 面板。*Since:* 2.466.0
- **可變字型** — 可變字型的每個軸（字重、寬度、光學尺寸、傾斜以及字型自帶的軸）都有滑桿，可設為任意值；提供具名實例；一次拖曳只佔一步復原。字型清單會標出可變字型。*Where:* Character 面板 ▸ Variable。*Since:* 3.66.0
- **視覺字距** — 根據字母的形狀確定間距。*Where:* Character 面板。*Since:* 2.466.0
- **文字轉輪廓** — 將文字轉換為由其輪廓構成的形狀圖層，或由其建立工作路徑。*Where:* Layer > Type。*Since:* 2.466.0
- **形狀內文字** — 用 Type 工具在形狀內部點選，文字會在其輪廓內排列。*Where:* Type 工具。*Since:* 2.466.0
- **文字效果預設** — 與時間軸相同的分層 3D 文字預設，即時繪製。*Where:* Type 選項欄，文字圖層的 Properties。*Since:* 2.411.0
- **預設適用於所有形狀** — 變形、環繞圓形、沿路徑、豎排和 3D 都會保留文字的預設（3D 側面使用其顏色並加深）。*Where:* ⌒ Shape / 3D… *Since:* 2.607.0
- **用文字填充形狀** — 讓文字在形狀內排列（Fit 自動調整大小），拉伸文字以填滿輪廓，或作為形狀的填充按行重複。*Where:* 右鍵點選形狀，Shape 工具列，Layer ▸ 🅰 Fill Shape with Text…。*Since:* 2.608.0
- **16 種變形預設** — 在 Arc … Squeeze 之外新增 Shell Lower、Shell Upper、Fisheye、Twist 和 Wedge。*Where:* ⌒ Shape / 3D…，Edit ▸ Transform ▸ Warp。*Since:* 2.608.0
- **文字和形狀上的變形網格** — 拖曳網格上的點（預設、3 x 3 … 5 x 5、拆分線）；文字仍可輸入，形狀仍可編輯，變形隨之更新。*Where:* Type / Shape 工具列中的 ⌗ Warp Grid，右鍵點選。*Since:* 2.608.0

### 鋼筆、路徑與向量遮罩

- **鋼筆** — 角點和平滑錨點、閉合、尖角、45 度步進、自動新增和刪除。*Where:* P。*Since:* 2.421.0
- **自由鋼筆與錨點工具** — 手繪並擬合曲線；新增、刪除和轉換錨點。*Where:* Shift+P。*Since:* 2.421.0
- **彎度鋼筆與橡皮帶** — 曲線平滑地穿過你點選的各點；預覽下一段。*Where:* P。*Since:* 2.425.0
- **路徑選擇** — 移動、複製、組合和變換整個元件；對齊和分佈元件。*Where:* A。*Since:* 2.421.0
- **直接選擇** — 錨點和控制柄，微移，角點或平滑。*Where:* A。*Since:* 2.421.0
- **移動工具和無工具可選取路徑** — 按一下路徑的線（工作路徑或已存路徑，使用這些工具時淡淡顯示）即可選取；拖曳移動，方向鍵微移，Esc 取消，Delete 刪除；按兩下節點即刪除該節點（直接選擇也可）。 *Where:* 移動工具（V）、無工具。 *Since:* 3.24.0
- **形狀或路徑模式** — 繪製形狀圖層或工作路徑；合併、減去、交叉或排除。*Where:* 選項欄。*Since:* 2.421.0
- **自定形狀工具** — 心形、星形、爆炸形、箭頭、對話氣泡、雲朵等，另有你自己的形狀。*Where:* U，Edit > Define Custom Shape。*Since:* 2.421.0
- **路徑面板** — 工作路徑、儲存的路徑、形狀路徑和向量遮罩；填充、描邊、建立選取範圍或遮罩。3.82.0：每條新路徑都是單獨一列（路徑 N、▣ 新增路徑），附 👁，頂部有 👁 全部顯示 / 隱藏；移動工具在路徑上顯示黑色箭頭，按一下開啟 〰 路徑內容（名稱、可見、☐ 🧊 3D 路徑）。3.84.0：路徑上的文字 / 圖層顯示其路徑（3D 時畫在文字所見之處）；3D 下也可拖曳節點、Alt+按一下新增節點；3D 路徑顯示視圖立方體（按一下面即該視角）；按兩下路徑進入 🧊 環繞。*Where:* Paths 分頁。*Since:* 2.421.0
- **向量遮罩** — 顯示全部、隱藏全部、目前路徑；濃度、羽化、反相、連結和柵格化。*Where:* Layer > Vector Mask。*Since:* 2.421.0
- **路徑跟隨畫面** — 裁切、畫布大小、影像大小和旋轉也會同時移動路徑。*Where:* 影像編輯器。*Since:* 2.421.0
- **任意路徑圓角** — 將路徑、合併形狀或向量遮罩中選取的角變為圓角。*Where:* Direct Selection，Radius 框。*Since:* 2.466.0

### 向量線條與繪圖工具

- **貝塞爾工具** — 尖角和平滑節點、15 度步進、閉合，或繼續延長開放線條。*Where:* F5。*Since:* 2.425.0
- **手繪、2 點線、折線、3 點曲線、B 樣條、節點鋼筆** — 其他曲線工具。*Where:* 再按一次 F5。*Since:* 2.425.0
- **箭頭與線條樣式** — 實線、虛線、點線、點劃線和自訂線條，帶起點和終點箭頭（箭頭、三角形、圓形、方形、菱形、橫條等）。*Where:* 曲線工具的屬性欄。*Since:* 2.425.0
- **形狀工具（節點）** — 選取並拖曳節點、控制柄和線段；新增、刪除、連線、斷開、反轉、閉合和精簡節點。*Where:* F10。*Since:* 2.425.0
- **輪廓筆** — 顏色、寬度、虛線、角、線端、位置、箭頭、置於填充之後、隨物件縮放。*Where:* F12。*Since:* 2.425.0
- **轉換為曲線** — 矩形、橢圓、多邊形或線條變為可編輯的向量線條。*Where:* Ctrl+Q。*Since:* 2.425.0
- **向量線條與路徑** — 線條可轉換為記住其輪廓的路徑，也可再轉換回來。*Where:* Layer > Vector Line。*Since:* 2.425.0
- **形狀工具** — 可將每個角分別設為圓角、扇形角或倒角的矩形、3 點矩形、帶餅形和弧形的橢圓、3 點橢圓、多邊形、星形、複雜星形、螺旋、網格紙和常見形狀，均為即時可調形狀。*Where:* F6。*Since:* 2.428.0
- **以繪製模式併入形狀** — 將新形狀以新建、新增、減去、交叉或排除的方式併入所選形狀。*Where:* 形狀工具列。*Since:* 2.439.0
- **藝術筆** — 預設、書法、壓力和噴塗筆觸，繪製後成為填充形狀。*Where:* F5。*Since:* 2.428.0
- **聯結器** — 直線、直角或圓角線條，會跟隨其連線的物件移動。*Where:* F8。*Since:* 2.428.0
- **標註** — 帶文字的 3 點標註。*Where:* F8。*Since:* 2.428.0
- **自動填充** — 閉合曲線或新形狀會以最後選取的顏色填充。*Where:* 曲線工具列。*Since:* 2.430.0
- **懸停與選取高亮** — 使用 Move 工具時，指標下的物件以藍色勾勒，選取的物件以橙色勾勒；在空白畫布上點選則不選取任何物件。*Where:* Move 工具。*Since:* 2.470.0
- **繪製後切換到移動工具** — 繪製形狀後會自動選用 Move 工具並選取新形狀（可關閉）。*Where:* CAD 工具列的設定。*Since:* 2.470.0
- **形狀模式、修剪、鏡像、偏移** — 形狀工具的形狀按鈕選擇模式：點選 = 新增，Shift+點選 = 選取的形狀變成它（下一個形狀替換它），Ctrl+點選 = 新增到它，Alt+點選 = 從它中減去，Ctrl+Alt+點選 = 相交；✂ 修剪剪掉輪廓上位於其他輪廓交點之間的一段（其餘首尾相連）；⇋ 翻轉 / 鏡像複製；⧈ 偏移擴大或縮小輪廓（圓角）；拿著形狀工具時也在右鍵選單中。*Where:* 影像編輯器 ▸ 形狀工具 (U)。*Since:* 2.810.0
- **全部取消選取、雙擊變換、統一的形狀模式** — Ctrl+Shift+A 清除所有選取（選取範圍、選取的物件、選取、節點）；雙擊形狀或其在 Layers 中的列 = Move 工具的控制柄（無邊框），再次點選 = 旋轉 / 斜切；Lasso 的線條在任何圖片上都可見，Polygonal Lasso 和 Bézier 會顯示通往指標的下一條邊；屬性列上的 ◻ ⊕ ⊖ ⊗ ⊘ 讓所有形狀工具進入該模式，模式符號顯示在指標旁邊。 *Where:* 影像編輯器。 *Since:* 2.819.0
- **插入框架、排列、形狀和文字的漸層、真正的剪下** — Insert Into Frame：粗黑箭頭，點選封閉形狀後選取的圖層放入其中（填色作為背景，排列順序保持，隨框架移動和縮放）；右鍵點選物件可 Bring to Front / Forward、Send Backward / to Back（框架內的圖層留在框架內）；Gradient 工具的拖曳可填色向量形狀（仍是形狀）或文字（漸層覆蓋）；Shape 工具的相加 / 相減 / 相交產生一個真正的輪廓。 *Where:* 影像編輯器。 *Since:* 2.821.0

### 向量工作面板

- **變換面板** — 圍繞九個錨點進行位置、旋轉、縮放和鏡像、大小和斜切操作，可生成副本。*Where:* Window > Dockers（Alt+F7）。*Since:* 2.429.0
- **造形面板** — 焊接、修剪、相交、簡化、前減後、後減前、邊界。*Where:* Window > Dockers。*Since:* 2.429.0
- **對齊與分佈** — 對齊到活動物件、選取範圍、頁面邊緣或頁面中心。*Where:* Window ▸ Dockers。*Since:* 2.429.0
- **物件屬性** — 向量形狀的填充（均勻或漸層）、輪廓和透明度。*Where:* Alt+Enter。*Since:* 2.429.0

### 框架與畫板

- **框架** — 將圖層放入閉合形狀內；圖層只在形狀內顯示，並隨形狀移動、旋轉和縮放。*Where:* Layer > Frame > Place Inside Frame。*Since:* 2.442.0
- **編輯與提取框架內容** — 單獨編輯內容、完成編輯或將內容取出。*Where:* 雙擊或右鍵點選框架。*Since:* 2.442.0
- **鎖定框架內容** — Move 工具會選取框架，其控制柄會連同內容一起變換。*Where:* Lock Contents to Frame。*Since:* 2.453.0
- **畫板** — 在一個畫面中包含多個各有尺寸的頁面，尺寸可來自預設或自行設定。*Where:* Layer > New > Artboard。*Since:* 2.447.0
- **畫板工具與從組建立** — 拖出新畫板，或將組轉換為畫板。*Where:* 再按一次 V，Layer > New > Artboard from Group。*Since:* 2.447.0
- **匯出畫板** — 將每個畫板匯出為單獨的 PNG。*Where:* File > Export > Artboards to Files。*Since:* 2.447.0

### 尺寸標註

- **尺寸標註工具** — 平行、水平 / 垂直和角度標註，按指定 dpi 換算單位。*Where:* F8。*Since:* 2.428.0
- **精確點** — 標註會吸附到節點、邊的中點、角點、輪廓和輔助線交點，懸停時顯示點的名稱。*Where:* 尺寸標註工具。*Since:* 2.441.0
- **即時端點** — 拖曳標註的端點，其數值隨之更新。*Where:* 對標註使用 Move 工具。*Since:* 2.441.0
- **每個畫面一個比例** — 輸入某個標註的實際尺寸和單位，所有標註都按該比例測量。*Where:* 屬性欄。*Since:* 2.441.0
- **標註組** — 每個標註都是由尺寸界線和尺寸線組成的組，根據其測量值重新繪製。*Where:* Layers 面板。*Since:* 2.457.0
- **自動標註** — 標註所選物件的整體寬度和高度。*Where:* Layer > Auto Dimension。*Since:* 2.458.0
- **平面圖標註** — 在閉合形狀外側標註每一面牆，另加整體尺寸。*Where:* Layer > Floorplan Dimensions。*Since:* 2.458.0
- **連續標註工具** — 沿一條線標註每兩個相鄰點之間的距離，另加總長。*Where:* F8。*Since:* 2.458.0

### 標尺、輔助線與吸附

- **帶單位的標尺** — 像素、毫米、釐米、英寸或點。*Where:* View > Rulers（Ctrl+R）。*Since:* 2.440.0
- **輔助線** — 從標尺中拖出、移動、鎖定、輸入位置、列出和清除。*Where:* View > Guidelines。*Since:* 2.440.0
- **吸附** — 吸附到網格、輔助線、物件、節點、中點、交點和頁面；Move 工具會吸附圖層的邊界框。*Where:* View > Snap To。*Since:* 2.440.0
- **網格按鈕與設定** — 間距、主網格線、線條或點、顏色和吸附距離。*Where:* 頂部欄，以及 Grids and Guides 設定。*Since:* 2.445.0

### 通道

- **通道面板** — 單獨檢視 RGB、Red、Green 或 Blue，或將通道的亮度載入為選取範圍。*Where:* Channels 分頁。*Since:* 2.423.0
- **Alpha 通道** — 可檢視、載入、重新命名和繪製的儲存選取範圍。*Where:* Channels 分頁。*Since:* 2.423.0
- **編輯單個顏色通道** — 繪畫、填充、濾鏡和調整隻改變所選的通道。*Where:* Channels 面板（Ctrl+3 到 Ctrl+5）。*Since:* 2.467.0
- **專色通道** — 疊加在畫面上顯示的油墨顏色和密度，需要時可合併到圖層中。*Where:* Channels 面板，Select > New Spot Channel。*Since:* 2.467.0

### 顏色、漸層與圖案

- **顏色色塊** — 預設顏色、互換（會重新繪製純色背景）、帶輪廓的大色塊。*Where:* D 和 X。*Since:* 2.396.0
- **調色盤** — 一條顏色條：點選設定填充色，右鍵點選設定形狀或文字的輪廓色；在像素圖層上則分別設定前景色和背景色。*Where:* 編輯器右邊緣。*Since:* 2.430.0
- **透明色塊** — 設為前景色時，畫筆會繪製出透明。*Where:* 調色盤和 Swatches 面板。*Since:* 2.430.0
- **漸層編輯器** — 預設及你自己的漸層，色標可設定顏色、不透明度和位置；供漸層工具、油漆桶、填充圖層和形狀使用。*Where:* Edit > Gradient Editor。*Since:* 2.434.0
- **圖案庫** — 從畫面定義圖案、圖案填充圖層、用圖案填充，並可在 Pattern Overlay 中使用你的圖案。*Where:* Edit > Define Pattern，Pattern Library。*Since:* 2.437.0
- **🖌 投影工具和 WP 圖層** — 在圖層中按下並拖到影子落下的位置（控點可再次移動；模糊 / 不透明度 / 顏色 / ✕ 移除）；文書處理圖層改為 WP 圖層（Layer ▸ New、WP 標記、✎ 在此 WP 圖層中輸入）。試算表的 Excel 匯出加入 Constants 工作表，開啟時恢復。*Where:* 🖌 影像編輯器（Shift+G）、▦ 試算表 ▸ 匯出。*Since:* 2.829.0
- **🖌 透明度漸層和漸隱滑塊** — 在圖層（圖片、形狀、文字、WP 圖層、組）中按下並拖曳：沿線從開始 % 漸隱到結束 %，線性或徑向；拖曳兩端或菱形（漸隱到一半的位置）；漸層填充和投影也有同樣的菱形（漸隱 / 影子不透明度）。套索、鋼筆和曲線工具只有在距起點 5 px 以內結束時才閉合——否則線保持開放。*Where:* 🖌 影像編輯器（Shift+G）。*Since:* 2.830.0
- **畫布上的漸層節點、矩形屬性列、✒ 外框工具** — 使用漸層工具時，形狀或文字的漸層線上每種顏色都有一個節點：拖曳移動，按兩下新增或刪除，按一下調色盤顏色或將其拖到線上可為節點著色或新增節點；列中可設定填色類型（線性、橢圓、圓錐、矩形）、節點的顏色、透明度與位置、重複 / 鏡像以及反轉。矩形的屬性列有旋轉角度、鏡像、圓角 / 扇形角 / 倒角以及相對角縮放（仍是可編輯的矩形）；每個向量都以 px、pt 或 mm 顯示外框寬度，以及顏色、箭頭與外框筆；工具列上的 ✒ 提供外框寬度、顏色與無外框。*位置:* G、屬性列、✒。*版本:* 3.91.0
- **透明度節點** — 透明度工具的線上每個不透明度都有一個節點（灰色方塊：黑 = 不透明，白 = 透明）：按兩下新增或刪除，拖曳，Delete；列中設定節點的不透明度與位置，按一下調色盤灰色或將其拖到線上可設定 / 新增節點；線性、橢圓、圓錐或矩形，重複 / 鏡像，向量形狀上可套用於全部、僅填色或僅外框。*位置:* Shift+G（透明度）。*版本:* 3.92.0
- **透視陰影、內陰影和塊陰影** — 陰影工具有 ◪ 陰影、◩ 內陰影和 ▰ 塊陰影：從圖層邊緣拖出的陰影以透視方式平躺在地面上（邊緣不動，列中有淡出與拉伸），每個陰影都有羽化方向（平均、內部、外部），內陰影在畫布上拖曳設定，塊陰影是沿拖曳方向延伸的實色陰影。*位置:* 陰影工具（G 群組）。*版本:* 3.93.0
- **⧓ 向量對稱** — 形狀、線條或文字獲得即時鏡像副本（1–12 條對稱線，像萬花筒一樣旋轉與鏡像），隨每次編輯而變化；在畫布上拖曳中心與旋轉控點，在屬性列設定線數與角度，移動時中心隨之移動；「完成」把副本變成獨立圖層；對稱繪圖模式使所繪內容都對稱。*位置:* 圖層 ▸ 對稱，曲線 / 形狀工具列上的 ⧓。*版本:* 3.94.0
- **可變外框、藝術筆刷、即時草圖、彈性節點** — 可變外框工具在線條外框上放置寬度節點（按一下並向外拖曳；預設：漸細、膨脹、收縮…）；藝術媒體的筆刷沿所畫路徑鋪設筆刷筆觸（內建 7 種，可將任意形狀儲存為自己的筆刷，或為選取的線條套用筆刷）；即時草圖把粗糙筆觸變成平滑曲線，可繼續延伸與調整形狀；形狀工具的彈性模式依距離遠近移動選取的節點。*位置:* F10（可變外框，⥈），F5（藝術媒體 ▸ 筆刷，即時草圖）。*版本:* 3.95.0
- **手動文字：字母節點、間距控點、首字放大、清單** — 在文字上使用形狀工具，每個字母都有一個節點：拖曳它（或選取的一組）只移動這些字母，在列中旋轉或復位；⇔ / ⇕ 控點拖曳字距與行距；段落文字可設 2–6 行高的首字放大；任何文字都可設項目符號、勾選或編號清單；路徑文字可設與路徑的距離。*位置:* 文字上的 F10、屬性列、路徑文字的屬性。*版本:* 3.96.0
- **調和與輪廓** — 調和工具把一個向量形狀拖到另一個形狀上，中間的形狀隨即出現（輪廓、填色、輪廓顏色與寬度逐步變化）；調和是一個跟隨兩端的圖層，列中有步數、加速、拆分為圖層與移除。輪廓工具從形狀、文字或圖片向外（或向內）拖曳，產生外部、內部或到中心的環，顏色從物件的顏色漸變到結束顏色，可設步數與位移。*位置:* 漸層群組（G）、屬性列。*版本:* 3.97.0
- **封套與變形** — 封套工具在形狀或文字周圍放置一個節點框：拖曳角、邊的中點或控點，物件隨之彎曲；預設（拱形、膨脹、收縮、旗幟、透視、傾斜……），自由或直邊；文字保持可編輯，形狀的封套可套用到其輪廓。變形工具拖曳向量形狀，產生推拉（花瓣或星形）、拉鍊（鋸齒或波浪、頻率、隨機）或扭轉效果，在形狀被其他操作修改之前可在列中調整，並可清除。*位置:* 漸層群組（G）。*版本:* 3.98.0
- **網格填色** — 網格填色工具用顏色節點網格覆蓋有填色的向量形狀（欄數與列數在列中設定）：選取節點（按一下、Shift、框選、全部），用調色盤、拖放或列為其上色，設定不透明度，拖曳節點彎曲顏色流向；節點之間顏色平滑過渡，重新劃分網格時顏色保留，移除即恢復一般填色。*位置:* 漸層群組（G）。*版本:* 3.99.0
- **網格填色：網格線與控點** — 在網格內按兩下即在該處新增一條網格線（在欄線上新增列，在列線上新增欄，在儲存格內兩者都新增；曲線與顏色保持不變）；所選節點的貝茲控點可彎曲穿過它的網格線（對側控點保持共線，按 Alt 單獨移動；「自動控點」可還原）。*位置:* 網格填色工具（G）。*版本:* 3.100.0
- **PDF/X 與印前檢查** — 印刷就緒匯出為 PDF/X-4（保留透明與圖層）或 PDF/X-1a：強制 CMYK 與內嵌字型，寫入由印刷機模型產生的色彩描述檔作為輸出意圖，以及 XMP 與 PDF/X 鍵；印前檢查列出無法內嵌的字型、低於 300 ppi 的圖片、RGB、細線、缺少出血、靠近裁切線的文字、超過上限的油墨以及 X-1a 中的透明——有錯誤時停止 PDF/X 匯出（仍然匯出＝一般印刷 PDF）。*位置:* 檔案 ▸ 匯出 ▸ 文件，印刷就緒。*版本:* 3.101.0
- **拼版與分色預覽** — 印刷匯出把頁面拼到 A4 / A3 / SRA3 / Letter / Tabloid 紙張上：依順序 N 合一、步進重複或騎馬釘小冊子（補空白頁到 4 的倍數、印刷順序的跨頁、正反面），附裁切與套準標記，並保留 PDF/X；分色預覽依油墨顯示頁面（C / M / Y / K 開關、每個印版以灰階顯示、指標處的油墨量、超出油墨上限的區域標紅）。*位置:* 檔案 ▸ 匯出 ▸ 文件（印刷就緒）、檢視 ▸ 分色預覽。*版本:* 3.102.0
- **特別色油墨、疊印、條碼與 QR 碼** — 向量形狀的填色可以是你自己命名的特別色油墨（色調、外觀與 CMYK 替代色；在 PDF 中為 Separation 顏色，在分色預覽中為獨立的印版，並由印前檢查列出），也可以設為疊印；圖層 ▸ 條碼 / QR 碼可產生 EAN-13、UPC-A、Code 128 或 QR 碼的向量群組（條為一個路徑，數字為文字，自動加入或檢查檢查碼）。*位置:* 屬性列、圖層選單。*版本:* 3.103.0
- **符號與物件樣式** — 形狀、文字圖層或它們的群組可變成符號（⧉）：放置副本並各自移動、縮放，修改任一副本的內容後「更新副本」即可讓每個副本在各自的位置與大小下同步變化；中斷連結則變回一般圖層。物件樣式是有名稱的外觀（填色 / 輪廓 / 不透明度，或字型 / 字級 / 顏色 / 粗細），從圖層取得、套用到其他圖層，並可在一處重新定義——所有使用該樣式的圖層隨之改變。*位置:* 視窗 ▸ 符號與樣式、圖層 ▸ 符號。*版本:* 3.104.0
- **符號：旋轉的副本、圖片、編輯符號** — 更新符號時各副本保留自己的旋轉、傾斜或翻轉；圖片與智慧型物件也可以是符號的一部分；「編輯符號」在橫幅下單獨顯示一個副本——完成即更新所有副本，取消則撤回變更。*位置:* 圖層 ▸ 符號、視窗 ▸ 符號與樣式。*版本:* 3.105.0
- **描摹圖片** — 圖片圖層（或可見畫面）變成新群組中的向量形狀：顏色（顏色合併為 2–32 種，每種顏色一個保留孔洞的填色形狀，最大的在最後面）、輪廓（黑白）或中心線（線稿變成沿每條線中間的單一筆畫，寬度與線條相同）；保留轉角的平滑、細節、排除白色背景；ComfyUI 執行時可先用 ControlNet 線稿處理。忙碌提示，一步復原。*位置:* 圖層 ▸ 描摹圖片… (3.106.0)
- **文字生成向量** — 文字變成可編輯的向量圖，全部在本機完成：提示詞面板的圖像風格畫出扁平的標誌、圖示或插畫（依顏色描摹，排除白色背景）、線稿（依中心線描摹）或剪影（一個黑色形狀）；方形、橫向或直向；一次 1–4 張，可從縮圖選一張或全部並排描摹；圖片可隱藏保留在形狀下方；未開啟頁面時會新建一頁。顏色描摹排除邊緣混合色（不再出現淡色圓環）。忙碌提示、停止、一步復原。*位置:* 圖層 ▸ ✨ 文字生成向量… (3.107.0)
- **向量筆刷** — 扭曲工具的筆刷在向量形狀的邊緣上塗抹：塗抹（拖動邊緣）、旋轉（Alt 反向）、吸引／排斥（按住持續作用）、粗糙化（齒的大小與間距，每筆一次）與平滑；列上有筆刷半徑與強度，[ ] 調整大小，圓環游標，每筆一步復原，結果是一般向量路徑。中心線描摹為每條線保留各自的寬度（每種寬度一個圖層）。*位置:* 扭曲工具（漸層組，G） (3.108.0)
- **沿路徑調和、文字封套轉曲線、填色傾斜控點** — 調和的步數沿選定的線、曲線或形狀分布（隨路徑旋轉、兩端移到路徑起點與終點、路徑變化時跟隨；拆分後保持位置）；文字的封套「套用」後變為來自字型的曲線並依封套彎曲；橢圓、矩形、圓錐填色有 ◇ 控點，可壓扁、拉伸與傾斜（Shift 僅壓扁；按兩下恢復）。*位置:* 調和、封套與漸層工具 (3.109.0)
- **圖樣透明、合併模式、陰影邊緣、塊陰影轉形狀** — 透明工具的圖樣（內建圖樣與紋理或您的圖樣庫；黑＝起點，白＝終點，縮放）與合併（圖層的混合模式）；陰影的羽化邊緣（線性、平方、反平方、平坦）；塊陰影 ⤓ 轉為形狀（圖層下方獨立的向量形狀圖層）。*位置:* 透明與陰影工具（漸層組，G） (3.110.0)
- **爬移、膠裝、輪廓與文字的特別色、疊印預覽** — 騎馬釘的爬移把內頁往書背方向移動（外層為 0，中間達到您設定的量）；膠裝拼版按 1–8 張的台疊放，每台內爬移；輪廓與文字圖層也可用特別色（PDF 中為分色顏色，文字仍是真實文字）；檢視 ▸ 疊印預覽將疊印圖層與下層混合顯示。*位置:* 檔案 ▸ 匯出（印刷就緒 ▸ 拼版）、屬性列、檢視選單 (3.111.0)
- **LiveSketch 計時器、單一字母的大小** — LiveSketch 的計時器把幾秒內開始的筆畫併入同一條曲線（靠近則連接或重塑，遠離則作為另一部分），之後開始新曲線；字母節點列可設定所選字母各自的大小。*位置:* LiveSketch 工具（F5）；文字上的形狀工具 (3.112.0)
- **形狀建立程式** — 重疊的向量形狀被切分成重疊形成的區域：指標下的區域會醒目提示，拖過多個區域即合併為一個形狀（起始區域的顏色），Alt+拖曳刪除；每次拖曳一步復原，未觸及的形狀保持原輪廓。*位置:* 圖層 ▸ ⬢ 形狀建立程式（Shift+M） (3.113.0)
- **即時上色** — 選取的形狀與線條（封閉形狀與開放線條皆可）成為即時上色群組：輪廓圍出的區域用即時上色油漆桶填色（按一下＝前景色，Alt+按一下清空，指標下的區域會醒目提示）；移動、變形或加入路徑，填色隨之跟隨；間隙（無／小／中／大）先封閉線條間的小缺口；⤓ 展開把已填色的區域變成一般形狀，✖ 釋放移除填色。*位置:* 圖層 ▸ 🪣 即時上色（Alt+Ctrl+X） (3.114.0)
- **即時上色：漸層、邊緣、穩定的顏色** — 區域保留形狀的漸層或網格，油漆桶也可填漸層（前景色→背景色，可設角度）；輪廓在線條交點處分成邊緣，油漆桶可逐條為邊緣著色、隱藏或復原；把線條推過已填色的區域時，每個區域保留其來源區域的顏色（分割的區域兩半都保留，合併的區域在縫隙閉合後恢復各自顏色）；展開保留漸層，著色的邊緣變成線條。*位置:* 圖層 ▸ 🪣 即時上色（Alt+Ctrl+X），油漆桶的上色／填色列 (3.115.0)
- **外觀堆疊與繪圖樣式** — 一個形狀上疊放多個填色與線條，每項有自己的顏色或漸層、寬度、虛線、不透明度與混合模式，以及效果（位移：填色擴大或縮小，線條向外或向內移動；平移；模糊）；可重新排序、隱藏、複製、清除；形狀本身的填色與線條也是其中的項目；物件樣式保留整個外觀（繪圖樣式）；簡單的堆疊以向量匯出到 PDF。*位置:* 視窗 ▸ ◈ 外觀…，視窗 ▸ 符號與樣式 (3.116.0)
- **外觀與即時上色的完善** — 帶效果的外觀在 SVG 匯出中保持向量（遮色片、模糊濾鏡、混合模式、漸層；向量線的 SVG 也是）；擴大的漸層填色把漸層保持到邊緣；文字圖層也有外觀（字母周圍的線條、填色、位移、陰影、光暈——文字仍可編輯，文字樣式也保留）；即時上色為邊緣著色時保留線條的箭頭與寬度描述檔。*位置:* 視窗 ▸ ◈ 外觀…，檔案 ▸ 匯出（SVG），圖層 ▸ 🪣 即時上色 (3.117.0)
- **重新上色圖稿與文字產生調色盤** — 所選圖稿的每種顏色（形狀、漸層、外觀堆疊、文字、即時上色、填色圖層）顯示在色輪與清單中：拖曳一種或連結的全部顏色，色相／飽和度／亮度，減少到 N 種，色彩和諧，貼齊色票，交換或保留顏色；✨ 本機 LLM 把文字變成調色盤，依由暗到亮對應；即時預覽，一步復原。*位置:* 編輯 ▸ 🎨 重新上色圖稿… (3.118.0)
- **外觀堆疊的向量 PDF 與色彩庫** — 帶效果的外觀在印刷 PDF 中保持向量（縮小的填色與移動的線條用位移輪廓，平移、不透明度、混合模式；只有模糊項是圖片），帶外觀的文字以字母外框寫出；重新上色圖稿依視覺把顏色對應到色彩庫（色票、特別色、網頁命名顏色、粉彩、大地色、亮色）並顯示名稱。*位置:* 檔案 ▸ 匯出（PDF），編輯 ▸ 🎨 重新上色圖稿… (3.119.0)
- **Shaper 工具與連接工具** — 隨手畫的形狀變成乾淨的形狀（直線、三角形、矩形或旋轉的四邊形、5～8 邊正多邊形、橢圓）；在重疊的形狀上塗鴉，可合併經過的部分或刪除一個部分；連接工具在擦過的地方連接兩個開放端點（交叉的端點被修剪）或封閉一條路徑。*位置:* 圖層 ▸ ✎ Shaper（Shift+N），圖層 ▸ ⟗ 連接工具 (3.120.0)
- **點滴筆刷** — 畫出的筆畫變成前景色的一個填色向量形狀；碰到同色形狀的筆畫與之合併，其他顏色在上方形成自己的形狀；Alt+拖曳從填色形狀中擦除；[ / ] 調整大小。*位置:* 圖層 ▸ 🖌 點滴筆刷（Shift+B） (3.121.0)
- **點滴筆刷：筆壓與即時上色** — 筆的壓力決定點滴筆刷的寬度（最輕時為大小的五分之一，經繪圖板曲線；關閉壓力 = 均勻）；在即時上色群組內畫的筆畫成為該群組的形狀（新的可填色區域），群組內同色點滴合併，擦除也會切開群組的輪廓。*位置:* 圖層 ▸ 🖌 點滴筆刷（Shift+B） (3.122.0)
- **智慧型參考線** — 用移動工具拖曳圖層時，貼齊其他圖層的邊緣與中心，在對齊的物件之間畫出洋紅色參考線並標明對齊方式；在列或欄中貼齊等間距並顯示兩段間距；Alt = 自由移動。*位置:* 檢視 ▸ 智慧型參考線 (3.123.0)
- **修正** — 選取封閉形狀時 ✨ 生成會再次把圖片放進形狀內，AI 結果的名稱恢復正常，時間軸的 ⚙ 編譯會等待仍在儲存的文字圖片 (3.124.0)
- **隔離模式 + 全域編輯** — 按兩下群組內的物件（或 圖層 ▸ ⧉ 隔離群組），即可在群組內工作，其餘內容變淡且無法選取，新圖層會放進該群組，頂部有路徑列，按 Esc 離開；編輯 ▸ 🌐 全域編輯可一次修改所有相似形狀（輪廓和變更的外觀設定，各自保持位置，一步復原）。*位置:* 圖層 ▸ ⧉ 隔離群組 · 編輯 ▸ 🌐 全域編輯 (3.125.0)
- **沒有 V1 也能編譯** — 故事板的第一個場景會放進空的 V1；只要其他圖層有片段，V1 為空時 ⚙ 編譯 / ⚡ 算繪預覽也會繼續（在下面墊一段與時間軸等長的黑色底片） (3.126.0)
- **圖樣編輯模式** — 選取圖層，編輯 ▸ ▦ 建立圖樣：編輯時拼貼會在四周即時重複顯示（格點、依列 / 依欄磚形、六邊形），可依圖稿大小加間距或手動設定；✓ 完成 將無縫拼貼存入圖樣庫，並保留圖稿供 ▦ 編輯圖樣 使用。*位置:* 編輯 ▸ ▦ 建立圖樣 / ▦ 編輯圖樣 (3.127.0)
- **散落筆刷和圖樣筆刷** — 🔁 圖樣的散落筆刷沿路徑散布複本（間距、隨機大小 / 散布 / 旋轉、種子），圖樣筆刷將拼貼沿路徑彎曲（形狀或圖樣庫的拼貼，延伸以符合 / 加入間距）；兩者都即時跟隨路徑和形狀 *位置:* 圖層 ▸ 🔁 圖樣（重複形狀）… (3.128.0)
- **向量形狀變 3D** — 圖層 ▸ 🧊 擠出形狀… / 🧊 旋轉形狀…：任何向量形狀（包括孔）都可變成背景透明的 3D 實體圖層，邊緣可圓角 / 倒角；編輯形狀時會自動重建。*位置:* 圖層 ▸ 🧊 擠出形狀… / 🧊 旋轉形狀… (3.129.0)
- **3D 圖層** — 多個 3D 實體作為一個場景繪製（同一視圖，實體之間正確遮擋，背景透明）：點擊實體即可選取，移動它（位置 X / Y / Z、✥ Move），顯示 / 隱藏 / 重新命名 / 移出，合併為一個 3D 圖層，匯出單一實體或整個圖層的 STL / glTF *位置:* 🧊 擠出 / 旋轉形狀 ▸ Into；🧊 3D Bodies 分頁；圖層 ▸ 🧊 Group into a 3D Layer（3.130.0）
- **旋轉實體與合併實體** — 3D 圖層中每個實體可單獨旋轉（旋轉 X / Y / Z、⟳ Turn 拖曳旋轉，繞其中心）；⊕ Combine 將圖層中的實體合併、剪下或相交（Fusion 的 Combine：目標 + 工具，保留工具，再次取出工具） *位置:* 🧊 3D Bodies 分頁；圖層 ▸ ⊕ Combine Bodies…（3.131.0）
- **放樣與掃掠** — Fusion 風格：在兩個或更多向量形狀之間放樣（每個形狀升到各自高度，平滑或直紋）；沿路徑（直線或鋼筆曲線，截面與路徑垂直）掃掠封閉形狀。兩者都跟隨形狀；新實體、合併、剪下或相交 *位置:* 圖層 ▸ 🧊 Loft Shapes… / 🧊 Sweep Shape…（3.132.0）
- **草圖器中的實體** — 📏 草圖器中的 Fusion 風格參數化實體：⬆ 擠出 / ↻ 旋轉選取的面（保留孔，圓為真圓），⧖ 放樣平行的面，沿選取的線 ➰ 掃掠一個面，◜ 圓角 / ◺ 倒角 / ▢ 薄殼，⊕ 組合兩個實體；附 ✓ 確定 / ✕ 取消的即時預覽，放入新實體或合併 / 剪下 / 相交（實體上的形狀向內時自動剪下），測量框輸入；選取實體的特徵 ✎ / 👁 / ✕，⤓ STEP；像群組一樣移動，在原處重建 *位置:* 草圖器 ▸ 工具列的實體組（3.136.0）
- **3D 工具列** — 浮在圖像編輯器畫布上方的工具列：選取形狀 → ⬆ 擠出 / ↻ 旋轉 / ◜ 圓角 / ◺ 倒角立即放入 3D 圖層（最近的、其他的或新建的），⧖ 放樣… / ➰ 掃掠…；非破壞性（形狀只是隱藏，實體跟隨它；一步復原）；選取 3D 圖層 → 實體的特徵及其數值直接在工具列中編輯（參數化，每次修改都重建），開 / ✎，◜ ◺ ▢ 立即加入，⊕ 組合…，⌂；檢視方塊在左上角；方向鍵像草圖器一樣移動 / 縮放檢視 *位置:* 圖像編輯器 - 選取形狀或 3D 圖層（3.137.0）
- **在畫布上拖曳深度** — Fusion 的箭頭：在 3D 工具列中選取的擠出在其末端面上顯示藍色箭頭；拖曳即可改變深度（即時顯示「Depth n」和新的末端面，Shift = 0.1 步進），放開後重建一次、一步復原；跟隨實體的位置 / 旋轉以及合併或剪下的擠出 *位置:* 圖像編輯器 - 選取 3D 圖層，移動工具（3.138.0）
- **擠出面、邊或頂點** — 3D 工具列的「選取」（實體 / 面 / 邊 / 頂點 / 任一）：點按實體選取其一（藍色）；⬆ 擠出 - 面被拉出（或推入 = 凹槽），邊變成新面，頂點變成新邊（向外或 ±X / ±Y / ±Z）；依選取位置重新找到的參數化特徵（跟隨先前的特徵），可拖曳箭頭改變距離 *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.139.0）
- **拖曳旋轉的角度** — 在 3D 工具列中選取的旋轉會在畫布上顯示虛線圓弧和圓形把手；沿圓弧拖曳設定角度（1°，Shift = 15°），放開後重建一次、一步復原 *位置:* 圖像編輯器 - 選取 3D 圖層，移動工具（3.140.0）
- **在面上繪製草圖** — 選取實體的一個面（3D 工具列 ▸ 選取：面）▸ ✎ 在面上繪製：該面成為繪圖平面，檢視正對它（也可只用 ⊥ 正視）；在其上繪製並選取的形狀透過擠出 / 旋轉 / 圓角 / 倒角 / 放樣 / 掃掠放到面上 - 合併（凸台）或剪下（凹槽），作為同一實體的特徵可用箭頭 / 把手拖曳；形狀被隱藏，實體跟隨它 *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.141.0）
- **拖曳圓角 / 倒角大小；懸停醒目提示** — 在 3D 工具列中選取圓角 / 倒角後，實體的圓角（倒角）邊上出現把手：往遠離邊的方向拖曳 = 半徑 / 大小變大（旁邊顯示 半徑 n / 大小 n，步長 0.5，按 Shift 為 0.1），一步復原；雙側擠出有第二個箭頭（另一側）；選取：面 / 邊 / 頂點 時，點擊將選取的物件在指標下醒目顯示 *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.142.0）
- **草圖器實體工具的把手** — 🧊 工具面板開啟時（⬆ 擠出、↻ 旋轉、◜ 圓角、◺ 倒角 - 新增或 ✎ 編輯），其數值在檢視中有把手：距離為箭頭（雙側擠出有第二個），角度為圓弧，半徑為圓角邊上的把手；拖曳時即時預覽跟隨，✓ 確定 = 一步復原；點擊實體的面即成為草圖平面（「Solid 1 的面」，⊥ 正視）- 在其上繪製的形狀擠出進該實體，往下拖曳 = 凹槽 *位置:* 草圖器 - 實體工具（3.143.0）
- **⏱ 草圖器的時間軸** — 視圖底部依建構順序列出實體的特徵並帶回溯標記：拖曳它（或 ⏮ ◀ ▶ ⏭）檢視實體當時的樣子、在標記處加入特徵、拖曳特徵調整順序、雙擊修改、右鍵抑制 / 回溯到此 / 重新命名 / 刪除；無法建構的特徵顯示為紅色並說明原因 *位置:* 📏 草圖器（模型中有 🧊 實體時）（3.163.0）
- **✂ 剖切滑桿** — 草圖器視圖右側可摺疊的滑桿，像切片軟體的層視圖一樣把模型剖開：單向（Z / X / Y / 垂直於所選面，上下兩個控點，中間的條帶同時移動兩者）或盒式（同時 X、Y、Z）；封閉實體的剖面會填滿並顯示剖切輪廓，控點吸附到模型的高度（↑ ↓ 逐級移動），旋轉與編輯時剖切自動跟隨，被剖掉的部分無法選取 *位置:* 📏 草圖器，視圖右側的 ✂ 剖切（3.164.0）
- **◇ 選取實體的面、邊與角點** — 在草圖器中，實體真實的面、邊與角點會在指標下醒目顯示，點擊即可選取（Shift / Ctrl 追加）：只對選取的邊導圓角 / 倒角、推拉或偏移選取的面、移動選取的角點——皆有即時預覽，插入時間軸標記處，可在時間軸上修改 *位置:* 📏 草圖器，實體面板 ▸ ◇ 選取（3.165.0）
- **➰ 沿任意 3D 路徑掃掠** — 草圖器的掃掠可沿任意方向的 3D 路徑（不再只限於一個平面），支援扭轉、終端寬度 / 高度 %（均勻放大縮小）與圓角；實體精確沿路徑產生，路徑隨特徵保存，可在時間軸上修改 *位置:* 📏 草圖器，➰ 掃掠（3.166.0）
- **✎ 即時編輯掃掠路徑 + 👁 隔離** — 掃掠實體變為半透明，可拖曳路徑的貝茲節點與控點（在朝向你的平面上或沿 X / Y / Z），附即時預覽；雙擊曲線加入節點，可設為平滑 / 尖角或刪除；隔離只顯示一個實體，剖切滑桿只作用於它 *位置:* 📏 草圖器，實體面板 ▸ ✎ 路徑 / 👁 隔離（3.167.0）
- **◎ 掃掠的站點** — 在剖面滑桿的切面與掃掠實體路徑相交處，◎ 站點設定該處輪廓的寬度、高度與旋轉；實體穿過每個站點（體積精確），站點列在實體面板中（X % / Y % / ↻ ° / ✕），並在 ✎ 路徑中顯示為圓環。*位置:* 📏 草圖器，✂ 剖面面板 ▸ ◎ 站點，實體面板 ▸ ◎ 站點 (3.168.0)
- **⌿ 讓剖面切割生效 + ⇔ 設為柔性** — 在剖面滑桿切過實體處，⌿ 保留 保留顯示的部分（時間軸中加入任意傾斜、可編輯的 ⌿ 切割步驟），⌿ 拆分 將其一分為二（其餘部分成為新實體）；⇔ 把擠出實體變成沿直線路徑的掃掠（同一實體），之後可彎曲路徑並加入站點。*位置:* 📏 草圖器，✂ 剖面面板 ▸ ⌿ 保留 / ⌿ 拆分，實體面板 ▸ ⇔ 設為柔性 (3.169.0)
- **⤳ 掃掠選取的面** — 將實體的平面沿距離掃出（向內則為切割），朝面內的方向彎曲一個角度（圓弧），末端在寬 / 高方向放大或縮小 — 任意輪廓（直邊、曲邊、帶孔），體積精確，可編輯的時間軸步驟。*位置:* 📏 草圖器，實體面板 ▸ ◇ 選取 ▸ ▢ 面 ▸ ⤳ 掃掠 (3.170.0)
- **⊚ 沿線的管道** — 在 3D 中任意繪製的線變成管道：圓形（⌀）或矩形（寬 × 高），空心（壁厚）或實心，帶圓角的直線段或平滑曲線，封閉的線為圓環；無需輪廓面，尺寸可隨後編輯，再用 ✎ 路徑彎曲或加入 ◎ 站點。*位置:* 📏 草圖器，實體工具 ▸ ⊚ 管道 (3.171.0)
- **◎ 沿路徑變化的形狀** — 掃掠或管道上的站點可以改變輪廓形狀：到該站點時平滑過渡為圓形（⌀）或矩形（寬 × 高），並在之後保持 — 圓變方再變圓，空心管道也可以。*位置:* 📏 草圖器，實體面板 ▸ ◎ 站點 ▸ 站點的形狀列 (3.172.0)
- **⤳ 面掃掠的模型上把手** — 拖動藍色箭頭設距離、圓形把手彎曲、末端兩側的箭頭設寬 / 高、角上的箭頭同時設兩者；懸停顯示名稱和數值，面板同步。*位置:* 📏 草圖器，◇ 選取 ▸ ▢ 面 ▸ ⤳ 掃掠 (3.173.0)
- **◎ 站點把手** — ✎ 路徑編輯時，每個站點的圓環都有把手：拖動側邊設 X / Y %，拖動角同時設兩者，旋轉把手繞環轉動；即時預覽，每次拖動一步復原。*位置:* 📏 草圖器，掃掠實體面板 ▸ ✎ 路徑 (3.174.0)
- **⊙ 孔、⊞ 陣列、⇋ 鏡射（草圖器實體）** — 在選取的點打孔（簡單 / 沉頭 / 埋頭，指定深度或貫穿），按列 / 網格或繞軸複製，沿選取的面或 X / Y / Z 平面鏡射 — 作用於整個實體或其某一步，可在時間軸中編輯。*位置:* 📏 草圖器，實體面板 ▸ ⊞ 陣列 / ⇋ 鏡射；◇ 選取 ▸ ▢ 面 ▸ ⊙ 孔 / ⇋ 鏡射 (3.175.0)
- **✏ 直接在曲面上繪製** — 在想繪製的位置點擊實體：在該點相切的平面上可用 直線 / 矩形 / 圓 / 多邊形 和 文字（字型輪廓）繪製，每個形狀立即顯示為貼在曲面上 - 投影（垂直向下）或包覆（像貼花，沿球面、圓柱和圓錐保持尺寸；在有凹坑的球上隨凹坑起伏）；✓ 完成 = 時間軸中的「曲面草圖」步驟（之後可旋轉 / 縮放 / 移動，即時）。*位置:* 📏 草圖器，實體面板 ▸ ✏ 在其上繪製；◇ 選取 ▸ ▢ 面 ▸ ✏ 在其上繪製 (3.176.0)
- **⧈ 曲面浮雕 / ▣ 凹雕** — 在實體上繪製的圖形（✏ 在其上繪製）按沿曲面的高度凸起或凹陷：頂面 / 底面就是曲面整體外移 / 內移 — 有凹坑的球上的文字保留凹坑，圓柱上的文字隨圓柱彎曲；也可平頂 / 平底；✓ 完成時開啟選擇面板（預設浮雕），模型上有高度箭頭，可在時間軸中編輯。*位置:* 📏 草圖器，✏ 在其上繪製 ▸ ✓ 完成 (3.177.0)
- **⬆ 凸台 / ⬇ 凹槽 / ⌧ 貫穿切除（來自曲面草圖）** — 在曲面實體上繪製的圖形沿草圖平面法線直線擠出：凸台的平頂位於其下最高點之上指定高度，凹槽的平底位於最低點之下指定深度，或直接貫穿實體 - 側面筆直，底部貼合曲面。*位置:* 📏 草圖器，✏ 在其上繪製 ▸ ✓ 完成 ▸ 用途 (3.178.0)
- **〰 沿曲面上所畫線條的管道** — 在實體上繪製的開放線條（✏ 在其上繪製）貼在其表面上；圓管沿線條延伸：放在表面上、半埋入，或切入成凹槽 - 可越過球面、繞圓柱。*位置:* 📏 草圖器，✏ 在其上繪製 ▸ ╱ 直線 ▸ ✓ 完成 ▸ 用途 〰 (3.179.0)
- **⬚ 作為模型起點的形狀 + ◯ 分段 + ✂ 封蓋** — 一鍵放置長方體、圓柱、管、球、圓錐或圓環，作為尺寸可編輯的 🧊 實體; 在 ⚙ 屬性中修改圓的分段數（和半徑）即重新繪製; 剖切的封蓋: 兩端 / 頂部 / 底部 / 無; 建築工具在按下 🏛 前隱藏; 修正在推拉形狀頂面上繪圖的問題，Esc 結束線條後工具保持不變。*位置:* 📏 草圖器工具箱 ▸ 形狀、⚙ 屬性、✂ 剖切 (3.180.0)
- **帶 MTP 的 Qwen4 35B-A3B** — 三個 Qwen4 下載（UD-Q4_K_XL、UD-Q5_K_XL、UD-IQ4_XS）放入 LLM 資料夾 - 權重、n-gram 表（保留在系統記憶體中）及 MTP 頭; 設定 ▸ LLM ▸ MTP 提前預測 1-4 個詞元以加快回覆（旁邊有 mtp- 頭的任何模型）。*位置:* 設定 ▸ 附加元件 ▸ LLM、設定 ▸ LLM (3.181.0)
- **💭 LLM 的思考程度** — 提示詞停靠欄中 🧠 旁的純圖示按鈕: 最高 / 高 / 中 / 低（不思考，預設）; 推理模型先思考以給出更好的回答（Qwen4: xhigh / high / low）。*位置:* 提示詞停靠欄，🧠 之後的 💭 (3.182.0)
- **Qwen4 35B-A3B Uncensored** — OpenUncensored 的去除拒絕版 Qwen4（Q4_K_M 或 Q6_K，帶 MTP 頭）作為 LLM 下載: 不拒絕，n-gram 表保留在系統記憶體中。*位置:* 設定 ▸ 附加元件 ▸ LLM (3.183.0)
- **無審查 LLM 下載僅限社群管理員** — 除非以管理員身分登入 bitGen 社群，否則不會在設定 ▸ 附加元件 ▸ LLM 中顯示（下載也會被拒絕）; 自己放入 LLM 資料夾的模型仍可使用。*位置:* 設定 ▸ 附加元件 ▸ LLM (3.184.0)
- **🧪 測試者與已驗證版本** — 新版本先發給社群測試者; 一位測試者的 ✓（且沒有 ✗）即向所有人發布（所有人複製和更新的 stable 分支）; 申請成為測試者、管理員審核、立即發布或暫緩。*位置:* 💬 社群 ▸ ⋯ ▸ 🧪 測試、狀態列的 🧪、設定 ▸ 一般 ▸ ⟳ 更新 (3.185.0)
- **即時拖曳；任意移動擠出的邊 / 頂點** — 每次拖曳 3D 把手（擠出 / 推拉面的箭頭、旋轉角度、圓角 / 倒角大小）時，實體在指標下即時重建，結束時一步復原；擠出的邊 / 頂點有一個圓環，可往任意方向移動（新面隨之拉伸貼合），Blender 風格：X / Y / Z = 單軸，Shift = 精細，Esc / 右鍵 = 還原，G = 不按鍵抓取，E = 擠出所選邊 / 頂點並抓取；工具列的自由 X / Y / Z *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.144.0）
- **多選、循環 / 環形選取、移動實體頂點、偏移面、給 AI 的乾淨 3D 圖層** — Shift+點擊多選面 / 邊 / 頂點，Alt+點擊邊 = 循環，Ctrl+Alt+點擊 = 環形；✥ 移動 (G) 移動實體自身的頂點（移動特徵，X / Y / Z，即時），⬆ 全部擠出 (E)，⧈ 偏移 (I) 內插面（內插 / 深度）；線條開關；✨ 提示詞編輯看到的 3D 圖層沒有輪廓線（電影感光照），結果以透明背景傳回 *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.145.0）
- **對選取的邊進行互動式圓角 / 倒角；面上文字** — 選取邊（Shift / Alt 循環 / Ctrl+Alt 環形）▸ ◜ 圓角邊 / ◺ 倒角邊 只處理這些邊，拖曳邊上的把手時實體即時重建（Fusion 方式）；選取一個面 ▸ T 面上文字… 檢視轉向該面，文字輪廓成為面上的形狀 - ⬆ 擠出（凸起 / 雕刻）、◜ 圓角、◺ 倒角把文字放到面上 *位置:* 圖像編輯器 - 選取 3D 圖層，3D 工具列（3.146.0）
- **3D 文字保持可編輯** — 文字圖層本身就是 3D 輪廓：T 面上文字 產生文字圖層，擠出 / 圓角 / 倒角之後可在 3D 工具列的 文字 / 字型 / 大小 中修改，實體上的字母依字型重新產生（一步復原）；任何選取的文字圖層都可擠出成跟隨文字的實體 *位置:* 圖像編輯器 - 選取 3D 圖層 / 文字圖層，3D 工具列（3.147.0）
- **3D 陣列與鏡像** — ⊞ 陣列 把一個特徵（凹槽、凸台、擠出…）或整個實體按列、網格或繞軸複製，可拖曳間距箭頭即時調整；⇋ 鏡像 把特徵或實體沿中線或選取的面鏡像 - 都是實體的參數化特徵 *位置:* 圖像編輯器 - 3D 圖層，3D 工具列（3.148.0）
- **3D 建構平面** — 由所選產生 ◇ 平面：自一個面偏移（可拖曳箭頭）、兩個面的中間、繞一條邊成角度、或通過三個頂點；在畫布上選取即可在其上繪製或以其為鏡像面，鏡像隨平面變化 *位置:* 圖像編輯器 - 3D 圖層，3D 工具列（3.149.0）
- **把圖案包覆到實體上（紋理）** — ◍ 紋理 在整個實體上加凹坑（高爾夫球）、滾花或凸點；◍ 包覆到實體 把你自己的形狀 / 文字圖層包覆上去（繞軸、繞中心、正面投影或均勻分布；平的或圓的每一塊沿表面壓入或凸起）- 圖層保持可編輯，實體隨之更新。圓和圓角現在在 3D 中是真正的圓 / 圓弧 *位置:* 圖像編輯器 - 選取 3D 圖層或形狀 / 文字圖層，3D 工具列（3.150.0）
- **3D 孔** — 在面（或建構平面）上點擊的位置 ⊙ 打孔（按 Shift 可在一個特徵中打多個）：簡單 / 沉頭 / 埋頭，直徑，深度（拖曳箭頭）或貫穿，平底或 118° 鑽尖 - 可陣列或鏡像得到更多 *位置:* 圖像編輯器 - 3D 圖層，選取一個面，3D 工具列（3.151.0）
- **點擊加入更多孔** — 3D 工具列顯示孔時，點擊面即在該處再加一個孔（同一特徵、相同尺寸），Alt+點擊孔將其刪除；孔在畫布上有標記 *位置:* 圖像編輯器 - 3D 圖層，3D 工具列中的孔（3.152.0）
- **3D 尺寸與齊平（無需草圖的約束）** — 選取兩個平行面 ▸ ↔ 尺寸：兩面之間的驅動距離（輸入或拖曳箭頭 - 第二個面、第一個或兩者移動以保持，即使前面的特徵改變也保持），或 ≡ 齊平 讓兩面對齊；尺寸線顯示數值 *位置:* 圖像編輯器 - 3D 圖層，選取兩個面，3D 工具列（3.153.0）
- **💻 程式碼停靠欄 + 🎮 聊天 LLM 操作 Unreal Engine 5.8** — 聊天中的程式碼進入可摺疊的程式碼停靠欄（每個程式碼區塊一個檔案、複製、儲存到你的資料夾；網頁應用在沙盒預覽中直接執行）；開啟 🎮 後 LLM 可在開啟的 Unreal 編輯器中放置模型、建立藍圖、設定物理、連接 Actor、加入軟體（bitGen Bridge 1.6.0），Unreal Python 僅在你同意後執行，藍圖圖表會被繪製並提供 Unreal 的複製貼上節點文字 *位置:* 提示停靠欄的 💻 / 🎮，💻 程式碼停靠欄（3.154.0）
- **📐 向量形狀的 2D 約束（無需草圖模式）** — 在畫布上選取形狀的邊 / 角，保持水平、垂直、平行、垂直相交、等長、長度、角度、距離、重合或固定；然後照常編輯（直接選取、鋼筆、微移、線條工具）- 你移動的角留在原處，其餘部分隨之調整；數值在工具列中輸入，畫布上顯示標籤，每次一步復原 *位置:* 🧊 工具列的 📐 約束（3.155.0）
- **🎮 聊天旁的 Unreal 檢視停靠欄** — 透過 bitGen 自己的環繞相機即時顯示開啟的 Unreal 關卡（拖曳 / 平移 / 縮放、🎯 聚焦 Actor、從編輯器視角開始），▶ 模擬 / ⏹ 停止執行物理並在畫面中顯示運動，🧊 將專案中的網格匯出並在 bitGen 自己的 3D 檢視器中旋轉；聊天 LLM 也能執行物理，在 Unreal 中操作過的回覆之後停靠欄會自動開啟（bitGen Bridge 1.7.0） *位置:* 🎮 Unreal 檢視停靠欄（3.156.0）
- **🎬 3D → 影片** — 把粗略的 3D 渲染（灰色形狀、替身人物、鏡頭運動）變成逼真的 MiniMax H3 鏡頭：布局、動作、時間和鏡頭路徑來自渲染，角色、材質和光線來自你的圖片和文字，聲音由 H3 產生；✎ 寫提示詞會寫出結構化提示詞，可選的 SelfLift 取樣器讓它更快 *位置:* 角色替換對話框 ▸ 引擎 ▸ 3D → Video (H3)（3.158.0）
- **提示詞文字大小 + LLM 知道日期和時間** — 提示停靠欄頂部的滑桿可將提示框文字調到 70%–250%（儲存在此瀏覽器；雙擊 = 100%，Ctrl + 滾輪微調），每次聊天都會把你電腦的日期、時間和時區告訴 LLM（語音助理也一樣） *位置:* 提示停靠欄頂部、提示聊天（3.160.0）
- **📎 供 LLM 分析的檔案** — 把 Excel 活頁簿、CSV / TSV、Word 文件、PDF 或文字 / Markdown / JSON 檔附加到提示中，聊天 LLM 每則訊息都會讀取，直到你移除；表格附帶從全部列計算出的統計（合計、平均、範圍、依群組合計），即使大表放不下數字也正確 *位置:* 提示停靠欄的 ＋ / 拖放、提示上方的 📎 條（3.162.0）

### 動作與自動化

- **動作** — 錄製選單命令、對話方塊、濾鏡和 Layers 面板中的更改，然後播放；動作可分組，並帶有一個預設組。*Where:* Actions 分頁（Alt+F9）。*Since:* 2.427.0
- **編輯動作** — 步驟開 / 關、在對話方塊處停止、插入停止和選單專案、功能鍵、按鈕模式、載入和儲存。*Where:* Actions 分頁。*Since:* 2.427.0
- **批處理** — 對多張圖片或一個資料夾播放動作，結果儲存到專案、相簿或下載資料夾。*Where:* File > Automate > Batch。*Since:* 2.427.0
- **指令碼** — 用 JavaScript 呼叫編輯器自己的命令：指令碼面板（專案中的指令碼、範例、▶ 執行、💾 儲存、↶ 復原本次執行、輸出）和有文件的 `bg` API（圖層、文字、填色、選取範圍、濾鏡、任何選單命令、動作）。*Where:* File > 📜 Scripts (Alt+Shift+Ctrl+J)、Window > Scripts。*Since:* 3.72.0
- **變數與資料組** — 一個設計、一張表、許多圖片：把圖層的可見性、文字（或寫在文字裡的 {欄名}）和圖片綁定到 CSV／貼上／手動輸入的表格欄；圖片依圖層的框符合、填滿、原樣或拉伸放置；在畫面中顯示任一資料組（一步復原）或恢復設計；把全部資料組（或一個範圍）依 {doc} {#} {欄名} 命名匯出為 PNG／JPEG（存入專案、圖庫或下載），或匯出為每組一頁的單一 PDF。*Where:* Image > Variables > 📊 Define… / Data Sets…，File > Data Sets as Files…，右鍵圖層 > 📊 Variables…。*Since:* 3.74.0
- **錄製畫筆筆觸和手繪選取範圍** — 在相同位置回放，並按畫面大小縮放。*Where:* Actions 分頁。*Since:* 2.468.0
- **條件步驟** — 如果文件為橫向、縱向或方形，有選取範圍，或含某類圖層，則播放一個動作，否則播放另一個。*Where:* Actions > Insert Conditional。*Since:* 2.468.0
- **影像處理器** — 將圖片儲存為 JPEG 和 / 或 PNG，可調整大小，也可先執行一個動作。*Where:* File > Scripts > Image Processor。*Since:* 2.468.0
- **快捷批處理** — 一個圖塊，將圖片拖放到上面即可對每張圖片執行動作。*Where:* File > Automate > Create Droplet。*Since:* 2.468.0
- **.atn 動作檔案** — 從 .atn 檔案載入動作組；能匹配的步驟會照常播放，其餘步驟載入後處於關閉狀態。*Where:* Actions > Load Actions。*Since:* 2.469.0

### 檔案

- **新建、開啟與儲存到 Images** — 以背景色新建畫面；將可見畫面儲存到專案的 Images 中。*Where:* File（Ctrl+N、Ctrl+O、Ctrl+S）
- **匯出為** — PNG、JPEG、WebP、JPEG XL、AVIF、GIF、TIFF、BMP 或 TGA，可設定品質和縮放，帶預覽並顯示檔案大小。*Where:* File > Export As
- **檔案資訊** — 標題、作者、描述、關鍵詞、版權和 URL，隨文件儲存，並寫入匯出的 PNG 和 JPEG 檔案。*Where:* File > File Info（Alt+Shift+Ctrl+I）。*Since:* 2.485.0
- **列印** — 適合頁面、指定尺寸或百分比，縱向或橫向，然後開啟系統的列印對話方塊。*Where:* File > Print（自 2.645.0 起為 Ctrl+Shift+P - Ctrl+P 會將提示詞面板置於最前）。*Since:* 2.485.0
- **聯絡表** — 將來自檔案或已開啟文件的圖片以網格排列在一個新文件中，每張圖片一個圖層，並帶標題。*Where:* File > Automate > Contact Sheet。*Since:* 2.485.0
- **裁切並拉直照片** — 找出掃描件上的每張照片，將其拉直，並作為單獨的文件開啟。*Where:* File > Automate > Crop and Straighten Photos。*Since:* 2.485.0
- **自動對齊圖層** — 以其中一個圖層為基準對齊所選圖層：透視、移動 / 旋轉 / 縮放，或僅移動。*Where:* Edit > Auto-Align Layers。*Since:* 2.486.0
- **自動混合圖層** — 用遮罩將圖層混合成全景圖（柔和接縫、匹配色調）或景深堆疊（每處取最清晰的圖層）。*Where:* Edit > Auto-Blend Layers。*Since:* 2.486.0
- **照片合併** — 將相互重疊的圖片（檔案或已開啟的文件）拼接成一個全景文件，每張圖片一個帶遮罩的圖層。*Where:* File > Automate > Photomerge。*Since:* 2.486.0
- **合併到 HDR** — 先對齊包圍曝光的照片，再將其融合為一張曝光良好的圖片。*Where:* File > Automate > Merge to HDR。*Since:* 2.486.0
- **影像模式** — Bitmap、Grayscale、Duotone（1-4 種油墨）、Indexed Color（調色盤、仿色、可使用 .act 檔案的 Color Table）、RGB 和 CMYK（印刷模型：紙張、黑版生成、總油墨量）。*Where:* Image > Mode。*Since:* 2.487.0
- **校樣顏色與色域警告** — 檢視畫面印刷後的效果，以及哪些顏色無法印刷；僅在螢幕上顯示。*Where:* View > Proof Setup，Proof Colors（Alt+Ctrl+Y），Gamut Warning（Shift+Ctrl+Y）。*Since:* 2.487.0
- **CMYK TIFF** — 匯出四色印刷油墨，交給印刷廠。*Where:* File > Export As > TIFF (CMYK, for print)。*Since:* 2.487.0
- **JPEG XL 檔案** — 開啟、置入和拖放 .jxl 圖片；以指定品質或無損方式匯出 JPEG XL；.jxl 圖片在應用中處處都能顯示，傳送給 ComfyUI 和合成時會轉為 PNG。*Where:* File > Open，Export As > JPEG XL，Assets 面板。*Since:* 2.479.0
- **複製與貼上** — 複製、剪下、貼上、原位貼上、合併複製，以及系統剪貼簿中的圖片。*Where:* Edit 選單
- **PSD 檔案** — 圖層、組、遮罩、不透明度、混合模式、可見性、圖層樣式、向量遮罩和形狀在匯入和匯出時均可保留。*Where:* File > Open PSD，Save as PSD。*Since:* 2.390.0
- **保留 PSD 智慧物件** — 嵌入的智慧物件會作為智慧物件開啟，並以置入圖層的形式存回。*Where:* PSD 檔案。*Since:* 2.469.0
- **SVG 路徑與形狀** — 將路徑匯出為 SVG，將 SVG 置入為形狀圖層。*Where:* File > Export Path as SVG，Place SVG as Shape Layer。*Since:* 2.421.0
- **PDF 檔案** — 頁面開啟後為不含文字的頁面影像，外加每行文字一個文字圖層；可使用所有工具編輯。*Where:* File > Open PDF。*Since:* 2.424.0
- **PDF 頁面** — 新增空白頁或另一個 PDF 的頁面，移動頁面（用按鈕或拖曳）以及刪除頁面；按新順序儲存，未改動的頁面保持原樣。*Where:* PDF Pages 頁面條，File > Add / Remove PDF Pages。*Since:* 2.488.0
- **儲存 PDF** — 修改過的頁面以真實、可搜尋的文字存回；未修改的頁面保持為向量。*Where:* File > Save PDF，Save as New。*Since:* 2.424.0
- **在 PDF 中嵌入字型** — 每行文字都以其本身的字型寫入（字型來自本機或字型資料夾），因此任何文字體系都保持為真實文字。*Where:* Save PDF 對話方塊。*Since:* 2.435.0
- **.bgi 專案檔案** — 圖層、遮罩、即時文字、形狀、填充、調整、樣式、帶濾鏡的智慧物件、路徑、通道、選取範圍和圖層複合均以完全可編輯的形式儲存在一個 zip 中，任何解壓工具都能開啟。*Where:* File > Save Project（Alt+Ctrl+S）。*Since:* 2.436.0

### 影像編輯器中的 AI

- **AI 面板** — 模型會看到選取範圍及一圈上下文邊距，並在羽化的選取範圍內以新圖層的形式給出結果。*Where:* AI 面板
- **生成** — 根據提示詞面板中的提示詞渲染到所選圖層的選取範圍中；Apply 將結果融合進畫面。*Where:* AI 面板的 Generate 分頁。*Since:* 2.444.0
- **編輯** — 使用 Qwen Image 2.1 edit 執行在提示詞面板中輸入的指令。*Where:* AI 面板的 Edit 分頁。*Since:* 2.444.0
- **重繪、移除與背景** — 按指定強度重新處理，移除所選內容，或重新生成其餘所有內容。*Where:* AI 面板
- **擴充功能** — 擴大畫布，並將畫面延續到新區域中。*Where:* AI 面板
- **結果** — 生成 1 到 4 個版本，進行比較，然後應用或放棄。*Where:* AI 面板
- **控制圖層** — 塗鴉、線稿、軟邊緣、Canny、深度、法線、姿勢或分割圖層通過 ControlNet 引導 AI。*Where:* Control 面板
- **合成** — 將圖層作為參考圖：把一個圖層中的物體放進另一個圖層的場景中。*Where:* AI 面板。*Since:* 2.390.0
- **傳送到參考圖** — 所選圖層會進入參考圖面板，可用於任何渲染。*Where:* Layer > Send to References。*Since:* 2.390.0
- **保留參考圖** — 參考圖面板一有變化就寫入專案（關閉應用後仍會保留），其中所有圖片都會儲存，F/L、Swap 或 Text 模式也不再丟失圖片。*Where:* 參考圖面板。*Since:* 2.548.0
- **輸入時即儲存共享提示詞** — StoryBoard 的共享提示詞會在輸入後片刻、離開輸入框時以及關閉時儲存。*Where:* StoryBoard > Scenes。*Since:* 2.548.0
- **在形狀或遮罩中生成填充** — 在形狀的輪廓或圖層的遮罩內生成，並裁切到其範圍內。*Where:* Layer 選單。*Since:* 2.437.0
- **生成到形狀中** — 當閉合形狀處於活動狀態時，結果會作為框架放入其中。*Where:* AI 面板。*Since:* 2.442.0
- **提示詞面板跟隨分頁** — Edit 分頁會將提示詞面板切換為影像編輯，Generate 分頁則切換為生成到選取範圍中。*Where:* AI 面板。*Since:* 2.451.0
- **從 3D 圖層生成** — 根據你目前看到的 3D 檢視生成一張新影像。*Where:* 3D 分頁。*Since:* 2.460.0
- **影像編輯器中的參考圖** — 拖入的參考圖會變成一個圖層；✨ Edit 可以把參考圖用作 Picture 2。 *Where:* 🖼 Image editor。 *Since:* 2.539.0
- **生成 = 新圖層** — 在影像編輯模式下，生成的圖片總是作為新圖層匯入，並使用提示詞面板中選定的風格（Generate 會列出 Krea 2 及其他所有風格）。 *Where:* 影像編輯模式下的提示詞面板。 *Since:* 2.549.0
- **無縫填充** — 選取範圍通過提示詞面板所選風格的專用工作流圖（編碼後的圖片 + 雜訊遮罩 + 差分擴散）進行填充，融合效果與 Krita AI 外掛相同；Krea 2、Klein 等風格現在都能用於填充。 *Where:* 有選取範圍時的影像編輯器，Generate / Refine。 *Since:* 2.550.0
- **像 Krita AI 外掛一樣填充** — 選取範圍周圍提供更多上下文，選取範圍先由其邊緣內容預填充，使用柔和遮罩，對未針對區域性重繪訓練的模型以 0.9 為起始值。 *Where:* 有選取範圍時的影像編輯器。 *Since:* 2.551.0
- **採用 Krita 外掛自身程式碼的填充與編輯** — Generate 以全強度執行，小區域放大後渲染，遮罩大小隨選取範圍而定，越過邊緣進行融合併匹配顏色，在選取範圍內 Edit 只改動選取範圍。 *Where:* 有選取範圍時的影像編輯器。 *Since:* 2.552.0
- **用編輯模型填充** — 在選取範圍中通過編輯模型執行 Generate / Remove / New background（選取範圍塗成綠色 + Krita 的指令），使新內容與場景融為一體；▾ Edit 可限定在選取範圍內，或限定在圖層自身的像素內。 *Where:* 影像編輯器的 ✨ AI 面板（👁）、提示詞面板。 *Since:* 2.553.0
- **Generate 適應選取範圍** — 無法看到選取範圍周圍內容的風格會按選取範圍自身邊界框的尺寸生成圖片，因此畫出的內容與選取範圍大小一致。 *Where:* 影像編輯器的 ✨ AI 面板（👁 關閉）、提示詞面板。 *Since:* 2.554.0
- **按模型系列採用 Krita AI 外掛的填充方式** — SDXL / Pony 使用 Fooocus inpaint 補丁，Illustrious / SD 1.5 / FLUX.1 使用區域性重繪 ControlNet，Remove 先用 MAT / LaMa 處理，並採用 Krita 的上下文邊界及其 Add content / Fill 模式。 *Where:* 影像編輯器的 ✨ AI 面板（填充行）、提示詞面板；安裝介面會列出所需節點包和模型。 *Since:* 2.555.0
- **⏳ 待處理** — 每次 ✨ 執行都直接進入佇列，無需等待；結果在編輯器內的一個面板中等待，✔ Apply 將其放到所屬圖層上方、該圖層的“✨ changes”組中，🗑 Delete 將其丟棄。 *Where:* 影像編輯器（✨ AI 面板中的 ⏳ Pending）。 *Since:* 2.556.0
- **所有 ✨ 模式都可使用參考圖** — 提示詞中的“picture N”會把 References 面板中的對應圖片帶入 Edit、Generate、Fill、Remove、Refine（通過編輯模型）；Compose 中則使用“ref N”。 *Where:* 影像編輯器的 ✨ AI 面板、提示詞面板。 *Since:* 2.556.0
- **AI 填充模型附加元件** — 用於 Krita 方式填充的節點包 + Fooocus / MAT / 區域性重繪 ControlNet 檔案，在 Settings ▸ Add-ons 中勾選並下載。 *Where:* Settings ▸ Add-ons ▸ AI fill models。 *Since:* 2.557.0
- **🔲 區域（影像編輯器）** — 畫布上的若干框，每個框寫明其中要放的內容；可逐框填充（每個框執行一次 ✨ Generate）、由 Edit 模型一次完成（在副本上勾出各框輪廓），或作為區域提示詞一次完成（生成新圖片，每個框的文字只作用於框內）。 *Where:* Image editor ▸ ✨ AI panel ▸ 🔲 Zones；與選框工具放在一起的 Zones 工具。 *Since:* 2.569.0
- **🎭 區域角色 LoRA** — 區域的 🎭 可選擇一個只在該框內生效的角色 LoRA（最多兩個不同的 LoRA），讓兩個角色在同一張圖片中各自保持自己的面孔；場景描述作用於整張圖片。 *Where:* Image editor ▸ ✨ AI ▸ 🔲 Zones ▸ ▦ Regional（Settings ▸ Add-ons ▸ Nougan Nodes）。 *Since:* 2.592.0
- **⚡ 即時生成（影像編輯器）** — Krita 的即時模式：每次更改後稍等片刻即重新渲染（以即時強度對整張圖片執行 Refine，並使用獨立的風格 / 步數 / 尺寸 / 🔒 種子），一次只渲染一張，以最新的更改為準，模型常駐載入，排在佇列最前，從不出現在佇列面板 / 相簿中；▣ 以混合比例顯示在畫布上；✔ Apply as layer 作為圖層應用。 *Where:* Image editor ▸ ⚡（選單列）/ View ▸ ⚡ Live Generation。 *Since:* 2.588.0
- **從 Full Screen 生成** — 在 🎨 Full Screen 中，Alt+G 在畫布上方顯示 Layers 面板和 ⏳ Pending，Ctrl+P 顯示提示詞面板：選取圖層，▾ Edit 或 Generate，從 ⏳ Pending 中保留結果——全程不離開全螢幕畫布；調色盤為 Alt+P。 *Where:* 影像編輯器 ▸ 🎨 Full Screen。 *Since:* 2.646.0
- **🖼 生成到選取範圍 / 整個畫布；編輯：區域性重繪 / 填充 / 擴圖** — 開啟影像編輯器時，✨ 生成會畫進選取範圍（沒有選取範圍則按畫布形狀鋪滿整個畫布），作為新圖層；✏ 編輯像 Krita AI 外掛一樣選擇 自動 / 區域性重繪 / 填充 / 擴圖，使用提示詞停靠欄的編輯模型。*Where:* 提示詞停靠欄的 ▾ + 影像編輯器。*Since:* 2.834.0
- **🖼 在空圖層上生成、非矩形選取範圍、WP 圖層、控點指標** — 空圖層 + ✨ 生成會用任何影像風格（勾選“覆蓋風格”時使用基本設定）填滿選取範圍形狀（或整個畫布），非矩形選取範圍外不留任何內容；非矩形選取範圍的填充為硬邊；點選 WP 圖層 = 文書處理；每個控點顯示自己的指標，拖曳時為強調色。*Where:* 影像編輯器 + 提示詞停靠欄。*Since:* 2.836.0
- **🖼 在形狀中生成、轉換為形狀、✨ 用 AI 撰寫** — 選取的形狀（包括鋼筆 / 貝塞爾 / 線條路徑）+ ✨ 生成會填滿形狀（閉合形狀變成裝著圖片的框架，開放線條按其區域裁切）；向量線條或路徑可轉換為帶填充和邊框的形狀；選取 WP 圖層時，提示詞停靠欄的 LLM 會把文章 / 報告 / 故事寫進去（也可依據 .txt、.md、.docx、.pdf 文件）——表格在正文中，圖表和圖片作為 WP 組中的圖層。*Where:* 影像編輯器 + 提示詞停靠欄。*Since:* 2.837.0

## CAD 與 3D

帶約束的精確繪圖、測量、CAD 檔案，以及由草圖生成的參數化 3D 實體。

### 草圖圖層

- **草圖圖層** — 由直線、矩形、圓和圓弧組成的 CAD 草圖，靠約束和尺寸保持形狀，帶有固定原點和兩條構造軸。 *Where:* Layer > New Sketch，或任意草圖工具。 *Since:* 2.462.0
- **草圖工具** — Sketch Select、Line、2-Point 與 Center Rectangle、Circle、3-Point Arc、Point 和 Sketch Dimension，各有自己的字母鍵。 *Where:* 工具列中的 N。 *Since:* 2.462.0
- **連續線段** — 逐點點選；接近水平或豎直的線會自動吸附並獲得 Horizontal 或 Vertical 約束；端點相遇處自動連線。 *Where:* Line 工具。 *Since:* 2.462.0
- **構造幾何** — 將所選物件轉為虛線構造線，它們永遠不會繪製到圖片中。 *Where:* X。 *Since:* 2.462.0
- **草圖選擇** — 在約束保持不變的同時選取並拖曳點、線和圓的邊。 *Where:* 使用草圖工具時按 S。 *Since:* 2.462.0
- **繪製草圖時的顏色** — 藍色表示仍可自由移動，黑色表示已完全約束，橙色虛線為構造線，灰色數字為從動尺寸。 *Where:* 草圖中。 *Since:* 2.462.0
- **輪廓轉形狀** — 每個封閉區域都會成為草圖上方的一個形狀圖層。 *Where:* Profiles > Shapes。 *Since:* 2.462.0
- **填充輪廓** — 以你選擇的線條顏色和線寬填充封閉區域。 *Where:* Sketch 分頁。 *Since:* 2.462.0
- **完成草圖** — 返回 Move 工具。 *Where:* Sketch 分頁。 *Since:* 2.462.0
- **儲存在 .bgi 中** — .bgi 檔案會保留所有約束；移動或縮放圖層時，其草圖隨之移動。 *Where:* .bgi 檔案。 *Since:* 2.462.0

### 約束與尺寸

- **約束** — Coincident、Collinear、Concentric、Midpoint、Fix、Parallel、Perpendicular、Horizontal、Vertical、Tangent、Equal 和 Symmetric。 *Where:* Sketch 分頁。 *Since:* 2.462.0
- **自由度** — 顯示還剩多少自由度，完全約束時顯示對勾。 *Where:* Sketch 分頁。 *Since:* 2.462.0
- **拒絕過約束** — 已由其他約束確定的約束會被拒絕，尺寸則改為從動尺寸。 *Where:* 草圖中。 *Since:* 2.462.0
- **草圖尺寸** — 直線的長度、兩點間的距離、兩條線的夾角、圓的直徑或圓弧的半徑；直接輸入數值，支援算式。 *Where:* D。 *Since:* 2.462.0
- **繪製時輸入尺寸** — 繪製過程中輸入長度和角度、寬度和高度、直徑或半徑；這些數值會作為尺寸保留下來。 *Where:* 任意草圖工具。 *Since:* 2.464.0

### 更多草圖工具

- **多邊形** — 指定中心、一個角點和邊數，多邊形保持在一個構造圓上。 *Where:* N 工具組。 *Since:* 2.463.0
- **槽** — 兩個半圓由相切的直線連線。 *Where:* N 工具組。 *Since:* 2.463.0
- **兩點圓與三點圓** — 由直徑或三個點確定一個圓。 *Where:* N 工具組。 *Since:* 2.463.0
- **樣條曲線** — 一條平滑穿過你點選的每個點的曲線。 *Where:* N 工具組。 *Since:* 2.463.0
- **修剪** — 剪掉直線、圓或圓弧在最近兩個交點之間的部分。 *Where:* T。 *Since:* 2.463.0
- **延伸** — 將直線延長到下一條直線或圓。 *Where:* E。 *Since:* 2.463.0
- **圓角與倒角** — 在拐角處生成相切圓弧或直線切角，其數值作為尺寸保留。 *Where:* F。 *Since:* 2.463.0
- **偏移** — 按一定距離生成保持平行或同心的副本。 *Where:* Sketch 分頁 > Modify。 *Since:* 2.463.0
- **偏移工具** — 點選一條鏈，再由指標決定偏移的方向和距離（也可直接輸入）；無論按什麼方向繪製的線都會一起向外或向內偏移，圓角拐角保持相連。 *Where:* Sketch 分頁 > Modify > Offset (O)。 *Since:* 2.494.0
- **鏡像** — 關於一條直線保持對稱的鏡像副本。 *Where:* Sketch 分頁 > Modify。 *Since:* 2.463.0
- **矩形陣列與圓形陣列** — 按行列或繞一點排列的副本，帶有相同的約束。 *Where:* Sketch 分頁 > Modify。 *Since:* 2.463.0

### 測量、單位與 CAD 檔案

- **測量** — 測量單個物件、兩個物件之間或封閉區域內的長度、角度、半徑、面積和周長；數值可複製。 *Where:* 使用草圖工具時按 M。 *Since:* 2.464.0
- **單位** — 像素，或帶比例的毫米和英寸。 *Where:* Sketch 分頁 > Measure and CAD files。 *Since:* 2.464.0
- **匯出 DXF** — 匯出 CAD、雷射和 CNC 程式都能開啟的 R12 DXF，構造線和尺寸位於各自的圖層。 *Where:* File > Export Sketch as DXF。 *Since:* 2.464.0
- **匯出 SVG** — 按實際尺寸匯出草圖及其線條和輪廓。 *Where:* File > Export Sketch as SVG。 *Since:* 2.464.0
- **匯入 DXF** — 將直線、圓、圓弧、多段線、樣條曲線和橢圓匯入草圖，可適配畫面或按實際尺寸，端點連線成輪廓。 *Where:* File > Import DXF。 *Since:* 2.464.0

### CAD 工具列

- **功能區工具列** — 分頁下是成組的大按鈕；點選組名可展開該組的全部專案；可摺疊為只顯示分頁。 *Where:* 影像編輯器和時間軸的頂部。 *Since:* 2.470.0
- **Sketch 分頁** — Create（新建草圖、直線、矩形、圓、圓弧、多邊形、槽、樣條曲線、點）、Modify（圓角、倒角、修剪、延伸、偏移、鏡像、陣列、構造）、12 種約束、Inspect（尺寸、測量）、Insert（DXF 匯入與匯出、SVG 匯出）以及 Finish Sketch。 *Where:* CAD 工具列。 *Since:* 2.470.0
- **Shapes 分頁** — Select（Move 工具、取消選取）、Draw（形狀工具）以及繪製後切換開關。 *Where:* CAD 工具列。 *Since:* 2.470.0
- **分頁跟隨目前工作** — 選取草圖工具或草圖圖層會開啟 Sketch 分頁；在時間軸上選取 3D 圖層會開啟 3D 分頁。 *Where:* CAD 工具列。 *Since:* 2.470.0
- **時間軸分頁** — Create（文字、3D 文字、3D 模型、攝影機、路徑、畫布工具）、3D（控制項、檢視、關鍵影格、烘焙）以及 Sketch。 *Where:* 時間軸的 CAD 工具列。 *Since:* 2.470.0
- **在幀上繪製草圖** — 播放頭所在的幀，或與時間軸尺寸相同的空白圖片，會在影像編輯器中開啟，並新建一個草圖圖層。 *Where:* 時間軸的 Sketch 分頁。 *Since:* 2.470.0
- **顯示或隱藏** — 工具列可以常駐顯示，也可以只在需要時顯示。 *Where:* Window > CAD Toolbar，或 ⌬ CAD 按鈕。 *Since:* 2.470.0
- **CAD 按鈕** — 選取草圖、草圖工具或 3D 實體時，CAD 工具列會自動顯示；工具列中的 ⌬ CAD 按鈕可讓它保持顯示（時間軸有自己的按鈕）。 *Where:* 影像編輯器和時間軸的工具列。 *Since:* 2.494.0
- **草圖流程** — Select 位於 Sketch 分頁最前；編輯草圖時 Create Sketch 隱藏；Finish Sketch 之後轉到 Solid 分頁。 *Where:* CAD 工具列。 *Since:* 2.494.0
- **從線段繼續繪製** — 所選直線兩端之外各有一個 ＋，點選即從該端開始使用 Line 工具。 *Where:* Sketch Select。 *Since:* 2.494.0

### 參數化 3D 實體

- **實體圖層** — 根據其特徵繪製的 3D 實體，作為智慧物件存在，因此移動、縮放、濾鏡和遮罩都能使用。 *Where:* CAD 工具列的 Solid 分頁，Layer > 3D Body。 *Since:* 2.471.0
- **拉伸** — 將草圖的封閉輪廓按距離拉伸，可單側、對稱或雙側，生成新實體，或與某個實體合併、剪下或求交。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **選取輪廓** — Extrude 和 Revolve 允許你點選要使用的封閉區域，指標下的區域會高亮顯示。 *Where:* Solid 分頁。 *Since:* 2.494.0
- **旋轉** — 將輪廓繞草圖的 X 軸、Y 軸或其中一條線按角度旋轉。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **圓角與倒角** — 對全部、頂部、底部、豎直或水平的邊進行倒圓或倒斜角。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **抽殼** — 將實體掏空，頂部或底部開口。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **分割實體** — 用平面切開；一側保留，另一側成為新的實體圖層。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **參數** — 帶單位（mm、cm、m、in、deg）的命名數值和表示式，供所有特徵使用；修改其中一個，實體隨即重建。 *Where:* Solid 分頁的 Change Parameters。 *Since:* 2.471.0
- **特徵清單** — 按順序列出所有特徵：可抑制、編輯、刪除或重新排序，出錯的特徵以紅色顯示。 *Where:* Body 分頁。 *Since:* 2.471.0
- **隨草圖重建** — 之後再編輯草圖時，由它生成的實體會隨之重建。 *Where:* 實體圖層。 *Since:* 2.471.0
- **檢視與環繞** — 主檢視、前視、俯視、右視、左視、後視，或拖曳實體環繞檢視。 *Where:* Solid 分頁。 *Since:* 2.471.0
- **檢視立方體與 3D 導航** — 點選立方體的面或角切換到對應檢視，拖曳它可環繞；Shift + 中鍵拖曳環繞實體，中鍵拖曳平移，滾輪縮放。 *Where:* 選取實體時的畫布。 *Since:* 2.494.0
- **外觀** — 顏色、金屬度、粗糙度和邊線，以及檢視的轉動、傾斜和滾轉。 *Where:* Body 分頁。 *Since:* 2.471.0
- **匯出 STL、glTF 和 STEP** — 將實體匯出為用於列印、3D 應用或 CAD 的檔案。 *Where:* Solid 分頁 > Export。 *Since:* 2.471.0
- **時間軸上的實體** — 將實體作為 3D 圖層傳送到時間軸；實體更改時它會自動更新。 *Where:* 時間軸的 Solid 分頁。 *Since:* 2.471.0
- **在影像編輯器中編輯** — 開啟影像編輯器並選取該實體。 *Where:* 時間軸的 Solid 分頁。 *Since:* 2.471.0
- **兩種引擎** — 在頁面中執行的 OpenCascade（精確的圓角、布林運算和抽殼，無需安裝）或本機上的 Blender。 *Where:* Settings > 3D。 *Since:* 2.471.0

### 影像編輯器中的 3D 圖層

- **3D 圖層** — 放在圖片中的 Daz 或 Blender 場景，每當檢視改變時由 Blender 重新渲染；遮罩、濾鏡和混合模式都能使用。 *Where:* Layer > New 3D Layer。 *Since:* 2.460.0
- **作為 3D 圖層的 3D 模型** — 專案 3D 模型中的 .glb / .gltf / .obj / .fbx / .stl 會作為 3D 圖層開啟：Blender 將它放進有燈光的場景，並讓攝影機對準它取景。 *Where:* Layer > New 3D Layer，或 🧊 Convert to 3D。 *Since:* 2.594.0
- **攝影機** — 場景攝影機，前、後、左、右或頂視，或調整轉動、傾斜、距離和鏡頭；在畫布上拖曳可環繞、平移和縮放。 *Where:* 3D 分頁。 *Since:* 2.460.0
- **姿勢** — 選取人物和骨骼，在其現有姿勢的基礎上轉動。 *Where:* 3D 分頁。 *Since:* 2.460.0
- **幀與渲染** — 選取動畫場景中的一幀；用 Quick、EEVEE 或 Cycles 渲染，可使用透明背景。 *Where:* 3D 分頁。 *Since:* 2.460.0
- **模型** — 通過數值或在畫布上拖曳來移動、轉動、縮放或隱藏場景中的物件；.blend 檔案本身不會改變。 *Where:* 3D 分頁 > Model。 *Since:* 2.541.0
- **Blender 模式** — 選取 3D 圖層後，提示詞面板的 Edit 和 Refine 會先用 Blender 渲染場景，再基於這張圖片工作；結果進入 AI 面板，✔ 可將其中一個保留為圖層。 *Where:* 提示詞面板的下拉選單。 *Since:* 2.541.0
- **Blender 圖層** — 在影像編輯器的畫布上使用時間軸的 Blender 場景工具（開啟 .blend、場景攝影機或自由檢視、移動 / 旋轉 / 縮放物件、儲存）；該檢視成為一個圖層，提示詞面板中的 Edit 會根據場景生成一個新圖層。 *Where:* 編輯器的 🟧 按鈕，或 Layer > New Blender Layer。 *Since:* 2.542.0
- **配合 Blender 場景使用參考圖** — 在提示詞中提到 References 面板中的某張圖片（"the face of the woman in picture 1"），它就會與場景一起傳送給編輯模型；編號和該詞會被改成模型自己的寫法（image 2、<image2>、Picture 2）。 *Where:* 🟧 Blender 分頁 > References。 *Since:* 2.546.0
- **在 Blender 檢視中縮放** — 🔍＋ / 🔍－、Alt+拖曳（向前 = 放大，向後 = 縮小）以及 ⌖ Zoom to object (Z)；在影像編輯器中不顯示播放條和 Auto-key。 *Where:* Blender 場景工具的按鈕。 *Since:* 2.546.0
- **按骨架選取繫結好的人物** — 點選帶蒙皮的身體會選取它的骨架，因此移動時整個人物隨之移動（而不只是控制項）。 *Where:* Blender 場景工具（時間軸和影像編輯器）。 *Since:* 2.550.0

### 從圖片生成 3D 場景和模型

- **圖片轉 3D** — Hunyuan3D 2.1（形狀）或 TRELLIS.2（形狀和紋理）可從任意圖片生成 .glb。 *Where:* Gallery 和 Assets 圖片上的 3D 按鈕。 *Since:* 2.404.0
- **用 AI 搭建場景** — 本地 LLM 用 58 類物件規劃 3D 場景和攝影機路徑，其餘部分使用 3D 模型；由 Blender 完成搭建。 *Where:* Blender 預覽的 Build 按鈕。 *Since:* 2.404.0

### SolidCraft 參數化 CAD

- **SolidCraft 全視窗** — SolidCraft 面板上的 ⛶ 會填滿整個視窗（標題欄和狀態列保留）並關閉其他面板；🗗 / Esc 將佈局恢復原樣。 *Where:* 📐 SolidCraft 面板。 *Since:* 2.638.0
- **📐 SolidCraft 面板** — 開源參數化 3D CAD（SolidCraft，MIT OR Apache-2.0）位於獨立面板中，包含 SolidCraft 的全部功能；設計和零件儲存在專案中，SolidCraft 的 Save 會使其保持最新；可將模型的圖片（或 SolidCraft 的渲染圖）送入影像編輯器，將模型作為時間軸 3D 圖層，將影像編輯器的草圖圖層送入 SolidCraft，並將 STEP / STL / OBJ / 3MF 匯入專案。 *Where:* 狀態列中的 📐 SolidCraft；Settings ▸ Add-ons ▸ SolidCraft。 *Since:* 2.578.0
- **從 SolidCraft 傳送** — 將零件傳送到影像編輯器、時間軸、📏 Sketcher（2.630.0：作為一個組——此前是 House builder）、Blender（隨之開啟並儲存為 .blend——找到 Blender 時顯示）和 Unreal（作為 Static Mesh 放入關卡——設定了 Unreal 專案時顯示；外掛 1.4.0）；僅在安裝了 SolidCraft 時顯示該面板。 *Where:* 📐 SolidCraft 的工具列。 *Since:* 2.579.0
- **✨ 在 SolidCraft 中生成零件** — 文字描述或圖片 -> CadQuery 程式碼（cadrille，或帶錯誤修復的本地 LLM）-> SolidCraft 自身可編輯的草圖、拉伸、切除、孔、圓角和倒角（按體積校驗；否則將 STEP 作為單個實體匯入）；程式碼可編輯並重新執行。 *Where:* 📐 SolidCraft ▸ ✨ Generate；Settings ▸ Add-ons ▸ CAD generate。 *Since:* 2.581.0

### Sketcher 建模

- **📏 Sketcher 面板** — 在 bitGen 中快速進行 3D 建模：在地面或面上繪製形狀，再推 / 拉成實體；模型儲存在專案中，邊做邊自動儲存，支援復原 / 重做。 *Where:* 狀態列的 Sketcher 按鈕（預設隱藏）。 *Since:* 2.619.0
- **推 / 拉** — 面變成實體；拉動盒子的頂面使其變高；在面上繪製的形狀可向內推（凹槽）或向外拉（凸臺）；推到另一側即成通孔；橫穿面的線會將面分割。 *Where:* Sketcher ▸ P。 *Since:* 2.619.0
- **精確尺寸與吸附** — 隨時輸入長度（m、cm、mm、英尺、英寸）、兩個尺寸、邊數或角度；指標會吸附到角點、中點、邊、面、原點以及紅 / 綠 / 藍座標軸（方向鍵或 Shift 鎖定其中一條軸）。 *Where:* Sketcher ▸ Measurements 框。 *Since:* 2.619.0
- **直線、矩形、圓、多邊形、偏移** — 繪圖工具；Offset 在面內生成一圈閉合環（房間四周的牆、框架）。 *Where:* Sketcher ▸ L / R / C / N / F。 *Since:* 2.619.0
- **移動、複製、旋轉、縮放、組、上色、擦除、捲尺** — 編輯工具；Ctrl+Move 複製；組作為整體被選取，雙擊進入組內編輯。 *Where:* Sketcher ▸ M / Q / S / G / B / E / T。 *Since:* 2.619.0
- **檢視與顯示樣式** — Iso / Top / Front / Right / Back / Left，透視或平行投影，顯示全部，著色 / 單色 / X 光 / 線框，陰影。 *Where:* Sketcher 的工具條。 *Since:* 2.619.0
- **Sketcher 接入 bitGen** — 將檢視圖片送入影像編輯器、作為 3D 圖層送到時間軸、作為場景送到 Blender、作為網格送到 Unreal；匯出 .glb / .obj / .stl；專案 3D 模型作為組匯入。 *Where:* Sketcher ▸ Send / Export / Import。 *Since:* 2.619.0
- **共用牆體的房間** — 兩次點選即可繪製一個房間（牆、地板、天花板）；拖到另一個房間附近時，它的牆會吸附到對方的牆上，兩個房間共用一面牆；每個牆面採用其所朝向房間的顏色。 *Where:* Sketcher ▸ Build ▸ U Room，然後 Select + 拖曳。 *Since:* 2.620.0
- **牆、地板、天花板、樓梯** — 獨立的牆（回到起點時閉合成房間）、沒有牆的地板、房間天花板的開 / 關、直跑樓梯。 *Where:* Sketcher ▸ Build ▸ W / J / K / V。 *Since:* 2.620.0
- **門和窗** — 單開門、雙開門、推拉門和玻璃門，或無門扇的門洞；單扇窗、雙扇窗和推拉窗，帶窗臺；點選任意牆即可放置（共用牆也會貫通），可沿牆拖曳，在面板中設定尺寸。 *Where:* Sketcher ▸ Build ▸ D / I。 *Since:* 2.620.0
- **屋頂** — 覆蓋一個或多個房間的人字、四坡、單坡或平屋頂，可設坡度、出簷和厚度；山牆端會用牆封閉。 *Where:* Sketcher ▸ Build ▸ Y Room roof（Shift+點選可新增房間）。 *Since:* 2.620.0
- **燈光** — 筒燈、吸頂燈、吊燈、枝形吊燈、射燈、壁燈、落地燈和檯燈，每一盞都是帶燈具的真實光源，可設顏色（暖到冷）和亮度；🌙 Night 顯示它們的照明效果；匯出為 glTF 光源。 *Where:* Sketcher ▸ Build ▸ X Light，工具條上的 🌙 Night。 *Since:* 2.620.0
- **建築面板** — 顯示所選物件（或工具將要建立的下一個物件）的設定：尺寸、高度、樣式、顏色、複製、轉向、屋頂、刪除。 *Where:* Sketcher ▸ 右側面板。 *Since:* 2.620.0
- **Sketcher 的大綱面板** — 列出每個房間及其牆、地板、天花板、踢腳線、頂角線、門和窗（Room 1 ▸ Wall 1、Ceiling 1 …），以及屋頂、地板、樓梯、燈光、家具、攝影機；👁 隱藏 / 顯示；房間分組；新房間自帶踢腳線 + 頂角線；牆可沿垂直於牆線的方向拖曳（Alt：自由拖曳），Shift+點選 = 整個房間。 *Where:* Sketcher ▸ 🗂 Outline。 *Since:* 2.639.0
- **Sketcher 攝影機和家具的旋轉環與鏡頭** — 選取的攝影機或家具會顯示可拖曳的偏航 / 俯仰 / 滾轉旋轉環（步長 5°，按住 Shift 自由旋轉）；其面板中有 Turn / Tilt (Pitch) / Roll；攝影機的 Lens 預設（Fisheye 8 mm、Ultra wide 14、Wide angle 24、35、50、85、135、200 mm telephoto），Focal length 與 Field of view 相互聯動。 *Where:* Sketcher ▸ Select，攝影機 / 家具的面板。 *Since:* 2.633.0
- **從 Sketcher 攝影機看出去的檢視** — View ▾ 列出所有攝影機；選取一個即切換到它的視角（使用其鏡頭），並跟隨其面板中的設定；環繞操作會離開該視角。 *Where:* Sketcher ▸ View ▾。 *Since:* 2.631.0
- **開啟門窗** — Open (%) 及開啟方向：門向內 / 向外擺開，窗扇向外 / 向內開啟，推拉式則滑開一扇。 *Where:* Sketcher ▸ 門 / 窗的面板。 *Since:* 2.631.0
- **自動屋頂、自動地板** — 每個新房間都自帶屋頂，並在牆下鋪一塊地板樓板；可按房間開 / 關。 *Where:* Sketcher ▸ U Room 的面板，房間的面板。 *Since:* 2.631.0
- **Sketcher 中的人物** — 站立 / 坐著 / 行走 / 揮手的人體模型，放在地板上，可命名、調整大小。 *Where:* Sketcher ▸ 🛋 ▸ People。 *Since:* 2.630.0
- **舊版本的房屋** — 舊版 House builder 儲存的房屋會轉換為 Sketcher 模型（房間、門窗洞口、家具、人物、攝影機、燈光、樓梯）。 *Where:* Sketcher ▸ ☰ File ▸ 🏠。 *Since:* 2.630.0
- **Sketcher 中的材質** — 帶紋理的材質（磚、石材、木地板、瓷磚、大理石、地毯 …），可塗到面、牆和地板上。 *Where:* Sketcher ▸ ▦ Materials ▾。 *Since:* 2.629.0
- **Sketcher 攝影機 + 360° 地點** — 兩次點選放置一臺攝影機；可通過它觀看；其畫面 + 深度圖 + 法線圖存入 Image 素材；還可從它生成 360° 全景圖作為 Location。 *Where:* Sketcher ▸ Z 📷 Camera。 *Since:* 2.629.0
- **🪄 佈置房間** — LLM（或該類房間的常用家具組合）為 Sketcher 房間擺滿家具。 *Where:* Sketcher ▸ 房間的面板。 *Since:* 2.629.0
- **Sketcher 中的家具** — 家具庫（39 件：客廳、餐廳、廚房、臥室、浴室、燈具、戶外；含材質和紋理）放在房間地板上，按 R 轉向，可拖曳、調整大小、著色、複製；專案的 3D 模型作為組匯入。 *Where:* Sketcher ▸ A 🛋 Furniture。 *Since:* 2.628.0
- **Sketcher 單獨最大化** — ⛶ 關閉其他所有面板（標題欄和狀態列保留）；⇲ Dock 將它們重新開啟。 *Where:* Sketcher 的標題欄。 *Since:* 2.628.0
- **模型的真實照片** — （2.627.0：一張乾淨的渲染圖 + 其深度圖，提示詞以 "Turn this 3D render into a photorealistic photograph of a building ..." 開頭）開啟提示詞面板使用 Sketcher 時：提示詞面板切換到 Image，使用編輯模型和 "create a real photo of the model in view"；Generate 將 Sketcher 的檢視變成照片，作為普通圖片存入 Image 素材；關閉 Sketcher 時，原來的模式、風格和文字會恢復。 *Where:* Sketcher + 提示詞面板。 *Since:* 2.626.0
- **Sketcher 圖層** — → Image editor 將檢視作為 📏 Sketcher 圖層傳送（再次傳送時更新該圖層）；→ Timeline 將模型作為 📏 Sketcher 圖層（3D）傳送。 *Where:* Sketcher 的工具條。 *Since:* 2.626.0
- **面的拉伸與扭轉** — 點選一個面：面板中有 Extrude（+ 向外，− 切除）和 Twist；拖曳該面可隨指標拉伸（Blender 風格）；Ctrl+拖曳可轉動它並使拉伸扭轉；輸入距離可修改上一次拉伸。 *Where:* Sketcher ▸ Select。 *Since:* 2.625.0
- **邊和角點** — 拖曳邊或角點即可移動（Shift：只沿一條軸）；Shift+點選新增更多邊，Ctrl+點選選取一個面周圍的整圈邊；邊有 Length、Extrude edge（生成新面）和 Fillet（半徑、分段數）；角點有 X / Y / Z。 *Where:* Sketcher ▸ Select，面板。 *Since:* 2.625.0
- **手動調整門窗** — 選取的門 / 窗兩側、頂部和底部有控制柄，可調整大小；窗可上下拖曳；面板中有 Elevation（離地高度）。 *Where:* Sketcher ▸ Select。 *Since:* 2.625.0
- **地板上的牆** — Room / Wall 工具的 Offset from floor edge（外牆面從地板邊緣向內縮排的距離）；拖曳房間的一面牆（房間隨之拉伸）——地板的吸附區域會顯示出來，牆會吸附到邊緣上；房間也會吸附到地板邊緣。 *Where:* Sketcher ▸ U / W，Select。 *Since:* 2.624.0
- **地形** — 建築周圍的地面：用軟畫筆抬高 / 降低 / 平滑 / 壓平；按高度繪製等高線，地面會在等高線之間平滑成形；使用高度圖圖片（黑 = 最低，白 = 最高）；將房間下方的地面整平；可設定尺寸、細節、材質、等高距和土體側面；等高線顯示在地面和平面圖上。 *Where:* Sketcher ▸ ⛰ Terrain (Alt+G)。 *Since:* 2.653.0
- **挖 / 填平臺** — 在地面上挖出 / 填築的水平平臺：點選其角點，設定標高（地面的平均高度，或直接輸入），以 1 : n 的邊坡回接自然地面，可選挖填 / 僅挖 / 僅填，以 m³ 顯示挖方和填方量；選取後可重新整平、重設坡度或再次應用；顯示在平面圖上。 *Where:* Sketcher ▸ ⛰ Terrain ▸ ✂ Cut / fill。 *Since:* 2.656.0
- **泳池** — 矩形（兩個角點或輸入尺寸）或自由形狀的泳池：淺水端 / 深水端及傾斜的池底，池邊磚（壓頂）、木平臺或兩者兼有，及其材質、內襯和水；池下的地面被挖除，四周地面整平；顯示池水體積；顯示在平面圖上。 *Where:* Sketcher ▸ 🏊 Pool，➤ Select 選取泳池。 *Since:* 2.657.0
- **貝塞爾曲線車道** — 沿路線逐點點選，車道會彎曲穿過這些點；拖曳其點和貝塞爾控制柄調整形狀（Alt：只調一側），Delete 刪除一個點；可設寬度、路面材質、路緣石，貼合地面或位於某一標高，平滑曲線；顯示在平面圖上。 *Where:* Sketcher ▸ 🛣 Driveway，➤ Select 選取車道。 *Since:* 2.659.0
- **從房間中拆掉一面牆，內牆 / 外牆** — Eraser / Delete / 🗑 Take this wall out 只拆掉一面牆（地板和天花板保留，共用牆會從兩個房間同時移除，使兩者相通；↺ Put back 可恢復）；每面牆可設為 Auto / Interior / Exterior，內牆的外側面使用其內側顏色，內牆在平面圖上顏色較淺。 *Where:* Sketcher ▸ 在牆上使用 ⌫ Eraser，➤ Select 選取牆。 *Since:* 2.660.0
- **牆體類型（分層構造）** — 一個牆體類型面板，每種類型由外到內的各層組成（磚、空氣層、防潮膜、填充保溫棉的木 / 輕鋼龍骨、保溫板、石膏板、抹灰、外掛板、砌塊、瓷磚 ...），顯示每層的厚度、牆體總厚度以及按比例繪製的剖面；可用於一面牆、一個房間、所有外牆或內牆——牆體按該厚度建造，以最外層著色，牆頂和平面圖上顯示各層接縫。 *Where:* Sketcher ▸ 🧱 Wall types；牆的面板 ▸ Wall type。 *Since:* 2.661.0
- **方正的牆端，從角部拖出牆** — 每面牆在角部以方正端頭收口（角部和自由端是獨立的構件）；用 Select 從角部的某一側或牆的端頭構件拖出，就會朝該方向生成一面新牆（從頂部拖出：任意方向），沿用原牆的高度、厚度和類型。 *Where:* Sketcher ▸ 在角部 / 牆端上使用 ➤ Select。 *Since:* 2.662.0
- **拆分牆、草圖平面、Look at** — 雙擊牆即可拆分（3D 或平面圖中）；選取一段可刪除或拖出，新牆會將其與房間連線；Wall 工具可在房間牆上任意位置開始 / 結束；角部 / 牆端可設寬度（牆垛）；點選的面即為繪圖工具所用的草圖平面（2.687.0：不再在其上疊加繪製任何內容），⊥ Look at 正對該面；2.688.0：點選牆的端頭構件會選取整面牆，雙擊則從該端推 / 拉牆，Ctrl+拖曳使移動保持水平 / 豎直，工具條始終留在螢幕上，✨ Photo 的提示詞只提及模型中實際存在的東西。 *Where:* Sketcher ▸ ➤ Select、✏ Wall、⊥ Look at。 *Since:* 2.663.0
- **🛤 道路工具** — 像 SimCity 一樣繪製道路：Dirt road、Street、Road、One-way、Avenue 和 Highway（車道、人行道、中央隔離帶、護欄、標線），貼合地面；坡度超過該類型的允許值時，⛏ 將地面開挖成均勻坡度，或 🚇 以隧道穿過（深谷上則架橋）；自動識別路口，並設定紅綠燈、停車 / 讓行標誌、停車線、人行橫道、路名牌和限速標誌；可選擇靠左或靠右行駛。 *Where:* Sketcher ▸ Ground ▸ 🛤 Road。 *Since:* 2.673.0
- **簷溝截面** — 屋頂的簷溝是一個截面：內建 Quad、Half round、OG（ogee 正面）和 Square line，也可像踢腳線或頂角線一樣在截面編輯器中自己繪製（直線和貝塞爾曲線），沿每條簷口掃掠生成並配有落水管。 *Where:* Sketcher ▸ 屋頂 ▸ Gutters / Gutter profile / ✎ Gutter profiles…。 *Since:* 2.671.0
- **貝塞爾截面編輯器** — 用節點和貝塞爾曲線繪製踢腳線、頂角線、框線和窗臺截面（內建圓弧各為一條曲線）；雙擊線段可新增節點，右鍵點選可將線段轉換為曲線 / 直線或刪除節點。 *Where:* Sketcher ▸ 踢腳線 / 頂角線 ▸ ✎ New / edit profiles…。 *Since:* 2.670.0
- **屋簷、封簷板和簷溝** — 每個屋頂的簷口可設為 Simple、Open（外露椽尾）、Boxed（平底簷口板）或 Closed（沿坡面襯板），配封簷板 + 山牆封簷板，帶落水管的方形或半圓形簷溝，各有自己的顏色。 *Where:* Sketcher ▸ △ Roof / 選取的屋頂。 *Since:* 2.668.0
- **物件面板：形狀、構造、重新命名** — Sketcher 的物件面板列出每個形狀（實體、形狀、線、組；點選即可選取，拖曳面可推 / 拉——組的面也可以），Construction 標題下列出平面（沿用草圖平面，或地面 / 正面 / 側面）和構造線（Tape measure + Ctrl，可被吸附），雙擊任意一行即可重新命名。 *Where:* Sketcher ▸ 🗂 Outline。 *Since:* 2.667.0
- **屋頂類型** — 人字、四坡、單坡、荷蘭式人字、截角人字（jerkinhead）、復折式、孟莎式、鹽盒式、四角攢尖、蝶形、平屋頂以及隨牆屋頂，通過圖片選擇，每種都有各自的坡度 / 比例 / 翻轉設定。 *Where:* Sketcher ▸ △ Roof (Y) 或選取屋頂的面板。 *Since:* 2.666.0
- **建築圖紙匯出為 PDF** — 每層的平面圖、四個立面圖以及屋頂 / 總平面圖，按比例繪製在 A4 - A1 圖紙上（橫向或縱向），可全部放在一張圖紙上，也可每頁一個檢視，帶以 mm 為單位的尺寸標註、標高、房間名稱和麵積，以及圖籤（指北針、比例尺、第 n 張 / 共 m 張）。 *Where:* Sketcher ▸ 📄 Plans。 *Since:* 2.665.0
- **照片風格（Sketcher）** — Sketcher 專為 ✨ Photo 使用的影像編輯風格，位於該按鈕旁；會被記住。 *Where:* Sketcher 的工具條。 *Since:* 2.696.0
- **屋面材料** — 預塗彩鋼板（波紋 / 肋形 / 直立鎖邊）、混凝土瓦或陶土瓦、石板瓦、瀝青瓦、陽光板：顏色、樣式、典型最小坡度警告，其重量計入框架校核，並在 ✨ Photo 中寫明。 *Where:* Sketcher ▸ 屋頂 / Roof 工具 ▸ Covering。 *Since:* 2.695.0
- **屋頂框架** — 椽子、屋脊、斜脊 / 斜溝、折坡檁條、頂棚擱柵、下檁條 + 支撐（校核椽子和頂棚擱柵，✔ Size them），或桁架佈置，適用於所有坡屋頂類型。 *Where:* Sketcher ▸ 選取的屋頂 ▸ 🪵 Roof framing（🪵 Show framing）。 *Since:* 2.694.0
- **牆體框架** — 每面牆中的木框架或輕鋼框架：頂板 / 底板、間距 300 / 450 / 600 的立柱、門窗邊柱 + 托柱、窗臺橫撐、橫檔、名義鋼帶斜撐、角柱；按房間統計總量。立柱尺寸不做校核（AS 1684 的立柱表）。 *Where:* Sketcher ▸ 選取的房間 ▸ 🪵 Wall framing（🪵 Show framing）。 *Since:* 2.693.0
- **樓面系統 + 過梁** — 房間下方的地面板、華夫格空心板、加勁筏板、墩柱支承的懸空樓板或架空木地板（短樁、托梁、擱柵）；擱柵、托梁和門 / 窗過梁按材料等級的力學效能做梁計算校核（✔ Size them）；🪵 Show framing。僅供參考——請對照 AS 1684 / 跨度表核實，樓板以 AS 2870 為準。 *Where:* Sketcher ▸ 選取的房間 / 門 / 窗。 *Since:* 2.692.0
- **牆體相互對接** — 新牆的端頭會抵在它所碰到的牆上停住（自身不加端蓋）；首尾相接時，原牆的端頭會繞轉角成形；落在某面牆的牆線上時，會被截到該牆的牆面。牆厚會記住上一次的設定（大於 2 = mm）。 *Where:* Sketcher ▸ ▮ Wall。 *Since:* 2.691.0
- **相連的牆** — 靠近另一面牆的端頭或角部時，Wall 工具會把點拉過去（⊕ 已連線；Shift = 自由）；相連的牆保持連線——拖曳其中一面，另一面的端頭隨之移動，從而變長或變短。 *Where:* Sketcher ▸ ▮ Wall / ➤ Select。 *Since:* 2.690.0
- **櫥櫃與置物架** — 嵌入式衣櫃、步入式衣帽間（L / U 形）、布草櫃、食品儲藏櫃和雜物櫃、書架、置物架：在對話方塊中設定佈局、尺寸、分格（掛衣、雙層掛衣、擱板、抽屜、鞋架）、櫃門、拉手和顏色，並即時顯示正檢視和平面圖；💾 自訂範本可用於所有專案；靠牆放置、面朝室內，↔ Fit the wall 適配牆長；繪製在平面圖和圖紙上。 *Where:* Sketcher ▸ 🛋 Furniture ▸ Cupboards & shelving。 *Since:* 2.689.0
- **人體模型** — 一個精細建模的女性人體模型（作者 dimasalcalde 和 zahers，CGTrader），用於 Sketcher 中的人物，按人物身高縮放。 *Where:* Sketcher ▸ 🛋 Furniture ▸ People ▸ mannequin (model)。 *Since:* 2.664.0
- **使用你的材質生成真實照片** — ✨ Photo 將渲染圖、其深度圖以及一張標註了模型材質和背景圖片的拼板傳送給編輯模型，使照片採用這些材質。 *Where:* Sketcher ▸ ✨ Photo，提示詞面板的 ✏ Edit (Sketcher)。 *Since:* 2.652.0
- **材質工具** — 每面牆的內側和外側、窗框和玻璃、地板、天花板、裝飾線、屋頂、樓梯：可使用顏色、內建材質或圖片（來自 Refs 面板、專案或檔案）作為重複紋理（大小、旋轉）；油漆桶為一面牆的一側上色（Shift：該側的所有牆）。 *Where:* Sketcher ▸ 部件的面板，Materials（paint）。 *Since:* 2.651.0
- **背景圖與 360° 天空** — 在模型後方放置一張參考圖片（鋪滿檢視），或將其作為全景天空包裹整個場景。 *Where:* Sketcher ▸ 🖼 Background。 *Since:* 2.651.0
- **選取與懸停高亮** — 被選取的物件以主題強調色著色，指標下的物件顯示為藍色（已選取時除外）——在 3D 和平面圖中均如此。 *Where:* Sketcher。 *Since:* 2.650.0
- **Shift + 右鍵拖曳縮放** — 向前（向上）放大，向後（向下）縮小，以按下的點為中心；單純右鍵點選仍會開啟選單。 *Where:* Sketcher、時間軸的畫布、影像編輯器（🎨 Full Screen 中也可以）。 *Since:* 2.648.0
- **縮放至所選** — ⊡ 讓所選內容充滿檢視：Sketcher 中的面或建築構件、時間軸上選取的圖層、影像編輯器的選取範圍（或選取的圖層）。 *Where:* Sketcher ⊡，時間軸 ⊡，影像編輯器 ⊡ / View ▸ Zoom to Selection (Ctrl+Alt+0)。 *Since:* 2.648.0
- **指標工具** — Sketcher 的 Select 以及時間軸和影像編輯器的 Move 都以指標箭頭顯示。 *Since:* 2.648.0
- **在 Sketcher 中多選** — 點選選取一個物件，Ctrl+點選新增更多（房間、牆、門、家具、燈光、攝影機、面）；拖曳其中一個即可全部移動，Delete 全部刪除。在 Orbit 中按 Esc = Select；Esc 永遠不會讓最大化的 Sketcher 停靠回去。 *Where:* Sketcher ▸ ➤ Select。 *Since:* 2.648.0
- **平面圖檢視** — 以應用的主題顏色從正上方檢視 Sketcher，一次顯示一層：牆體以實心剖切顯示，門帶開啟弧線，窗帶玻璃和窗臺，樓梯帶踏步和 UP 標記，家具和燈光以平面符號顯示，每個房間標有名稱、寬 × 長和麵積；所有工具都可在其上繪製，點選可選取符號；Orbit 會讓它恢復平放。 *Where:* Sketcher ▸ 📐 Plan，View ▾ 📐 Floorplan。 *Since:* 2.647.0
- **Esc = Orbit** — 按一次 Esc 即放下目前工具並取消選取，在所有 Sketcher 檢視（3D、平面圖、攝影機檢視）中切換到 🔄 Orbit。 *Where:* Sketcher。 *Since:* 2.647.0
- **房間寬度和長度** — 每個房間的面板都有 Width 和 Length（矩形保持其角點不動，其他形狀則被拉伸）；Room 工具的 Width × Length 一次點選即可放置該尺寸的房間。 *Where:* Sketcher ▸ 房間，Room 工具。 *Since:* 2.647.0
- **在攝影機自身視角中移動和轉動攝影機** — 通過選取的攝影機觀看時，✥ Move / ⟳ Rotate 會在檢視前方顯示其箭頭或旋轉環；攝影機與檢視一起移動 / 轉動；Esc 取消選取。 *Where:* Sketcher ▸ 攝影機的面板，👁 Look through。 *Since:* 2.643.0
- **攝影機移動和旋轉控制項** — 選取的攝影機會高亮顯示（無邊框），並顯示 X / Y / Z 移動箭頭：拖曳攝影機可在其目前高度上移動，拖曳箭頭可沿單軸移動（步長 1 cm）；雙擊可切換到旋轉環，再雙擊切回；點選其他物件則選取該物件。 *Where:* Sketcher ▸ Select，攝影機。 *Since:* 2.641.0
- **每個部件的專屬屬性** — 在檢視或大綱中點選牆、地板、天花板、踢腳線、頂角線或地板樓板，會顯示其專屬面板：牆的長度、高度和內側顏色，地板的標高，天花板的類型；Delete 關閉該部件。 *Where:* Sketcher ▸ Select，🗂 Outline。 *Since:* 2.640.0
- **踢腳線、頂角線、框線和窗臺的截面** — 圖片下拉選單中有 30 種內建截面；踢腳線沿牆掃掠，轉角斜接（在門框處止住），頂角線位於天花板下方，門窗套線環繞門（兩面）和窗，另有窗臺；✎ Profiles… 可繪製自訂截面（1 mm 網格上的點，按寬 / 高縮放）並儲存在專案中。 *Where:* Sketcher ▸ 踢腳線 / 頂角線 / 門 / 窗的面板。 *Since:* 2.640.0
- **斜牆** — 雙擊牆頂新增一個切點，向上 / 向下拖曳（山牆端）；選取頂邊後拖曳或輸入其高度（單坡牆）；Delete 刪除切點 / 邊。 *Where:* Sketcher ▸ Select。 *Since:* 2.624.0
- **隨牆而定的天花板和屋頂** — 房間的天花板可設為 None / Flat / Follows the walls' slope；隨牆的屋頂帶有簷口寬度。 *Where:* Sketcher ▸ 房間的面板，Y Roof。 *Since:* 2.624.0
- **Sketcher 採用 bitGen 的配色；雙擊空白處 = Orbit** — 面板及其 3D 檢視使用主題顏色；雙擊空白處會取消所有選取並進入環繞。 *Where:* Sketcher。 *Since:* 2.624.0
- **Sketcher 的獨立視窗和 File 選單** — ⛶ 讓它充滿標題欄與狀態列之間的整個 bitGen 視窗（之後 ⇲ Dock 將其放回，2.624.0），✕ 將其關閉；☰ File：新建、開啟、儲存、另存新檔、重新命名、匯入、匯出、傳送、刪除、關閉；🖼 → Image editor 和 🎞 → Timeline 按鈕；⌂ Cut-away。 *Where:* Sketcher 的標題欄和工具條。 *Since:* 2.620.0
- **📷 讓相機在房屋中漫遊** — 在平面圖上拖曳相機，3D 檢視會透過它觀察；方向鍵使其轉向和俯仰，Shift / Alt 使其升高和降低。 *Where:* 🏠 House. *Since:* 2.532.0
- **📽 投射圖片** — 目前的視圖就是投影機：把圖庫、素材、參考圖或本機的一張圖片投射到視圖看到的東西上（每面牆分開計算、地板、天花板、屋頂、門窗、樓梯、繪製的形狀、地面），或只投射到選取的部分——圖片完整放進視圖、在邊框處精確裁切、只落在朝向投影機的面上，兩次投射重疊時後者優先；清單中可 ☐ 隱藏、👁 回到投射時的視圖、🗑 刪除，每次操作可復原一步，並隨模型儲存；✨ Photo 看得到它，匯出的 .glb（專案的 3D 模型、Blender、Unreal）以真正的材質貼圖帶上它。*位置：* Sketcher ▸ 📽。*版本：* 3.6.0
- **💎 精細細節（Direct3D-V3）** — 一張圖片加上它的粗略 3D 模型（可由 🧊 轉為 3D 的 Hunyuan3D 2.1 從圖片自動產生，或用專案中的模型）變成細節豐富的模型：Direct3D-V3（DreamTech，SIGGRAPH Asia 2026）在有號距離體素上雕刻細節——512、1024 或 1536 解析度、可設面數、小顯存可用省記憶體模式；<name>_detail.glb 以粗模的大小與位置進入 3D 模型並匯入 Sketcher。附加元件（程式碼 MIT；DINOv3 需授權：在 Hugging Face 接受 Meta 的授權）；flash-attn 與需要編譯的部分由 bitGen 自己的替代實作執行，不需要 CUDA 工具包。*位置：* Sketcher ▸ 💎 Fine detail；Settings ▸ Add-ons ▸ 💎 Fine detail。*版本：* 3.7.0
- **🧍 在視圖中移動、旋轉、擺姿 DAZ 角色；每個物件都有 👁** — 拖曳選取的 DAZ 角色在地面上移動，腳下的黃色圓環用於旋轉；在 🕺 Pose 中，選取的骨骼周圍有三個圓環（紅／綠／藍＝它的 X／Y／Z 滑桿，限制在其範圍內，🪞 Mirror 同樣生效）；✥ 在角色身上平移或旋轉資源（道具、頭髮、服裝）並隨角色儲存，⟲ 還原。🗂 Outline 中每個形狀與形狀群組、每個標題、每個 DAZ 角色及其部件都有 👁（隱藏的形狀不繪製、不可選取、不匯出；標題的 👁 一次隱藏或顯示其下全部）。*位置：* Sketcher ▸ 📚 DAZ（3D 視圖、🧭 DAZ Explorer ▸ In the model ▸ ✥）；Sketcher ▸ 🗂 Outline。*版本：* 3.8.0
- **🧩 Ming 分層設計** — 為每個圖層命名並說明內容（＋ Add layer、↑ ↓、位置）；Ming-Image Design（ComfyUI 中在 0.2 文字編碼器公開前使用 0.1） 依列表產生設計，Ming-Image-0.1-Design-Layer 再把它拆成這些圖層 —— 每層都是獨立的透明圖層，放在 🧩 群組裡，名稱與你所取的一致，扁平設計隱藏保留在下方。也可以拆分目前開啟的圖片。在 ComfyUI 內建的 Ming-Image 節點（0.46.0 或更新版本）上以 Comfy-Org 的檔案執行（附加元件：int8，已下載時使用 bf16），或在 OpenRouter 上執行。*位置：* Image editor ▸ Layer ▸ 🧩 Ming Layered Design…；Settings ▸ Add-ons ▸ 🧩 Ming layered design。*版本：* 3.9.0（ComfyUI 版 3.12.0）
- **✂ 把圖層拆成多個圖層 / 🧩 分層圖片範本** — 圖層面板底部只有圖示的 ✂，用 Ming-Image 把選取的圖層（圖片、文字、形狀或群組）拆成多個圖層：只給圖層數（讓 Ming 決定）或給清單；結果放在其上方的 🧩 群組中，依原圖層的形狀裁切，原圖層隱藏保留。✨ 用 AI 建立 ▸ 🧩 分層圖片：LLM 規劃圖層，Ming 對話框開啟並已填好。*位置：* 圖層面板的 ✂、Layer ▸ ✂ Split Layer Into Layers…、File ▸ ✨ Create With the AI… *版本：* 3.13.0
- **🏞 分層場景 + 🛤 地面與透視** — 把一張圖做成分開的圖層：背景、每個物件各自一層且完整不缺、文字為文字圖層。📷 照片合成（一張場景由編輯模型拆開 - 光線一致）或 🎨 海報 / 美術作品（每層各自生成）；🤖 LLM 規劃各列。🛤 沿地面拖動物件，越接近地平線越小，🌑 陰影跟著移動。*位置：* Layer ▸ 🏞 Scene in Layers…、Layer ▸ 🛤 Ground & Perspective Tool、✨ Create With the AI ▸ 🏞 Scene in layers。*版本：* 3.14.0
- **🕳 文字隧道** — 3D 隧道文字：拖出一個正方形或圓形，一個單字沿四面牆（或圓環）重複排列，以真實透視伸向中間透明的洞；7 種預設（方形、圓形、走廊、深處漸隱、偏心、雙色圓環、俯視高塔），行數、洞的大小、漸隱、明暗、洞的位置、顏色、字型；選取的隧道可即時修改（一次復原）；矩形 / 橢圓形狀圖層也可轉換。 *Where:* Layer ▸ 🕳 Text Tunnel Tool, Layer ▸ 🕳 Text Tunnel From Shape。 *Since:* 3.16.0
- **🧩 照片馬賽克** — 用你自己的數百張照片重新拼出一幅圖：選一個資料夾（包括其中的子資料夾，在電腦上讀取，不上傳），每個格子放入顏色 3 × 3 分布最接近的照片；橫向格子數、正方形 / 4:3 / 3:4、附近不重複、最多使用次數、格子配色、疊加原圖、間隙；產生新圖層或最大 6 倍的新圖片。 *Where:* Image ▸ 🧩 Photo Mosaic…。 *Since:* 3.18.0
- **🧱 圖片 → 3D 場景** — 放入一張圖片：Vision 模型找出其中的主要物體，Qwen Image 2.1 edit 把每個物體去背並做出乾淨背景（物體去掉後的畫面），360 outpaint LoRA 把背景擴展成 360° 環境，Hunyuan3D 2.1 / TRELLIS.2 為每個物體產生 3D 模型，Stable Audio Open 1.0 為場景和每個物體產生聲音——最後在專案的 3D 模型裡得到一個場景 .glb：物體放在圖片中的位置（方向、地面上的距離、高度），全景包圍相機。⤒ 在 Sketcher 中開啟、👁 3D 環視、▶ 聲音、⤓ 下載。全部在這台電腦上執行（各模型的授權：Qwen Research 僅限非商業；Stability AI Community 年營收低於 100 萬美元免費）。🌍 Walk-in world（附加元件：HunyuanWorld 1.0——不可在歐盟、英國、韓國使用，FLUX.1 Fill 僅限非商業，需 24 GB 顯示記憶體）把全景變成可以走進去的分層 3D 世界。*位置：* Sketcher ▸ 🧱 Picture → 3D scene。*版本：* 2.975.0
- **🦴 綁定骨骼** — 用 UniRig（MIT，附加元件）為專案中的 3D 模型（人、動物、生物，例如 🧊 Convert to 3D 或 🧱 Picture → 3D scene 做出的模型）產生骨骼和蒙皮權重：3D 模型裡得到 `<model>_rigged.glb`，可在 Blender 或時間軸上擺姿勢、做動畫。*位置：* Sketcher ▸ 🦴 Rig ▾、🧱 對話框裡的 🦴 Rig。*版本：* 2.976.0
- **📚 Daz 素材庫** — 不是 Daz Studio 的替代品（只用於輕量任務；Daz Studio 是非常強大的角色製作軟體）：bitGen 直接讀取你自己的 Daz 內容資料夾（無需啟動 Daz）——帶縮圖的人物和角色、形體調整、套在人物骨骼上的服裝／頭髮／解剖部件、我們自己的布料和頭髮物理（輕量懸垂）、照片產生的臉——輸出帶骨骼的 `<name>_daz.glb`。加密的 Daz Connect 內容會被略過。*位置：* Sketcher ▸ 📚 Daz library。*版本：* 2.977.0
- **🧍 為 Daz 角色擺姿勢 + 💪 它自己的肌肉反應** — 不是 Daz Studio 的替代品（只用於輕量任務；Daz Studio 是非常強大的角色製作工具）：用 `<name>_daz.glb` 自己的骨骼在 3D 中擺姿勢（在清單中選骨骼或點擊身體，在角色自身的限制內旋轉，另一側鏡像）；角色的 JCM（關節控制變形）依它自己的 DSON 公式即時跟隨，關節彎曲時肌肉隆起、皺褶出現；沒有 JCM 的角色使用我們自己的彎曲隆起。建立角色時也會套用其調節公式（ERC）。姿勢依角色保存，可存為 .json。*位置：* Sketcher ▸ 📚 Daz library ▸ 🧍 Pose…。*版本：* 2.979.0
- **🧬 DAZ Tools** — 不是 Daz Studio 的替代品（只用於輕量任務）：Sketcher 自己工具列中的 📚 DAZ（3.2.0：不在頂部選單列），在主欄左側開啟 📚 DAZ 素材庫停靠欄，右側開啟 🧭 DAZ 瀏覽器（你的角色及其組成：人物、服裝、頭髮、解剖部件）與 🎚 形狀控制（所選角色的調節滑桿，依群組、可搜尋、只看已改）；在瀏覽器中建立、擺姿勢、開啟與儲存。關閉即隱藏兩側。*位置：* 選單列 ▸ 🧬 DAZ Tools。*版本：* 2.980.0
- **📷 從照片產生 Daz 身體（兩種方式）** — 不是 Daz Studio 的替代品（只用於輕量任務）：把你自己的 Daz 人物變形成照片中的人，因此它的 UV、骨骼、肌肉形狀與服裝貼合都保持不變，照片被畫進這些 UV。**A - 調整滑桿**：視覺模型標出身體關鍵點，依比例擬合人物自己的身體滑桿（填入真實身高則尺寸也準確）。**B - 掃描 + 包覆**：照片先產生 3D 形狀（Hunyuan3D 2.1 / TRELLIS.2），人物被包覆到它上面成為自己的變形，顏色烘焙進人物的 UV。每次嘗試都在瀏覽器中產生一個新角色：兩種都試，留下更好的。*位置：* 🧬 DAZ Tools ▸ 🧭 Explorer ▸ 📷 Body from a photo。*版本：* 2.981.0
- **📏 用身高與體重產生 Daz 身體** — 不是 Daz Studio 的替代品（只用於輕量任務）：輸入身高（cm）、體重（kg），如有還可輸入三圍（胸、腰、臀）；人物自己的身體滑桿會被擬合（體重由身體體積算出），體型（偏瘦、普通、健壯、豐滿）決定使用哪些滑桿。📏 Measure it 顯示角色目前的數值。每次產生一個新角色。*位置：* 🧬 DAZ Tools ▸ 🧭 Explorer ▸ 📏 Height & weight。*版本：* 2.982.0
- **🎬 為 Daz 角色加上 Mixamo 動作** — 不是 Daz Studio 的替代品（只用於輕量任務）：開啟從 Mixamo 下載的動畫（FBX、Without Skin），它會在你的角色上播放——對應 Genesis 3 / 8 / 9 的骨骼，修正 T 姿勢與 A 姿勢的差別，步幅依腿長縮放（或原地），角色自己的肌肉形狀逐幀跟隨；⤓ Bake 把帶動作的角色副本存為 glTF 動畫，供時間軸 3D 圖層或 Blender 播放。*位置：* 🕺 Pose ▸ 🎬 Motion (Mixamo)。*版本：* 2.982.0
- **Sketcher 裡的 DAZ 停靠欄** — 不是 Daz Studio 的替代品（只用於輕量任務）：在 Sketcher 中採用類似 Daz Studio 的版面——📚 DAZ 素材庫浮在 3D 視圖上，🧭 DAZ 瀏覽器與 🎚 參數（形狀 / 姿勢 / 動作）停靠在旁邊，一個按鈕顯示或隱藏。把人物拖進 3D 視圖，它就以帶骨骼的角色站在那裡；選取後，點擊或拖放服裝、鞋子、頭髮、解剖部件、姿勢預設與形狀預設到它身上；點擊身體選骨骼擺姿勢；也可在它身上播放 Mixamo 動作。*位置：* Sketcher ▸ 📚 Daz library。*版本：* 2.983.0
- **Sketcher 中的 Daz 動物** — TriAx 權重的人物（Genesis 3 / 8、Daz Horse 3 等動物）用自身權重擺姿勢；看不見的角色會說明原因（沒有表面、形狀損壞、尺寸），狀態列顯示尺寸，視野外的新角色會讓視圖轉向它。 *Where:* Sketcher → 📚 DAZ Library。 *Since:* 3.24.0
- **分散在多個庫中的 Daz 產品** — 載入檔案和 data/ 位於不同內容資料夾的產品也能載入：bitGen 會查找你設定的資料夾、檔案本身所在的庫、Daz Studio 知道的所有庫（Content Directory Manager），並依檔名找到移動過的資料檔；找不到時會說明是哪個檔案、查找了哪裡以及該怎麼做（加密的 Daz Connect 副本會如實說明）。 *Where:* Sketcher ▸ 📚 DAZ Library。 *Since:* 3.27.1
- **🦴 Daz 關節與 IK** — Alt+J 顯示 Daz 角色的關節；拖動一個關節，肢體會在人物本身的限制內透過反向動力學跟隨（手肘和膝蓋只朝正確方向彎曲），拖動髖部時雙腳保持著地，Ctrl + 點擊可固定關節；姿勢與 🕺 Pose 相同。 *Where:* Sketcher ▸ Daz 角色 ▸ Alt+J。 *Since:* 3.28.0
- **Sketcher 的 ⚙ 停靠欄和方向鍵** — ⚙ 屬性面板（所選工具的設定、所選物件）和 🗂 大綱放進左側工具箱旁一個可摺疊的停靠欄（« 摺疊成細條）；Sketcher 的其他面板——🧱 牆體類型、📚 DAZ 素材庫、🧭 DAZ 瀏覽器、🎚 DAZ 參數——可以作為分頁或作為下方獨立的停靠欄停靠進來（拖動分頁、把素材庫的標題拖到上面，或用 ▾），也可以回到原來的位置；版面會被保存。沒有工具進行到一半時，**↑ / ↓** 放大 / 縮小，**← / →** 繞垂直軸旋轉視圖（Shift：步幅更大）。*(2.984.0)*
- **Sketcher 的 🔍 縮放、🏛 建築和 DAZ 修正** — 工具箱裡的 🔍 縮放（拖動 / 點擊）；頂部工具列的 🏛 建築按鈕可隱藏或顯示所有建築工具；Delete 刪除在視圖中選取的 DAZ 角色（↶ 復原可恢復）；瀏覽器列出角色實際建構的每個部件（身體、眼睛、嘴、移植件、頭髮、衣服），可用 👁 顯示 / 隱藏；🎨 材質預設（眼睛顏色、妝容、皮膚）會被繪製上去；會轉動或移動整個人物的姿勢（躺、跪）會被套用並在重新載入後保留；✨ 照片保留角色（作為人物寫入提示、出現在深度圖中），渲染失敗時會說明原因。*(2.985.0)*
- **Sketcher 的 ✂ 拆分與方向鍵** — 工具箱裡的 ✂ 拆分為部件：一個群組變成每個部件一個群組（匯入的模型按其網格名稱，其他按互不相連的部分），一步即可復原。方向鍵平移視圖；Ctrl+↑ / ↓ 縮放，Ctrl+← 顯示全部，Ctrl+→ 縮放到所選。*(2.986.0)*
- **圖片預覽中的 🌐 全景 3D + 帶參考圖的 ✨ 照片** — 在預覽中把圖片作為環繞你的 360° 全景觀看：拖動、縮放、方向鍵 / WASD、自動旋轉、全螢幕，👓 VR 左右或上下格式，立體全景按眼分別顯示。Sketcher 的 ✨ 照片會使用提示面板中的參考圖和提示詞（兩者都沒有時只渲染場景）。*(2.987.0)*
- **🙂 像本人的頭部 + 介面大小縮放全部** — 📷 由照片產生身體時也會塑造頭部（寬度、眼睛以上的高度、下巴——來自照片中的臉或一張臉部特寫），並把臉部繪製在已繪製的身體上；介面大小滑桿（60 - 250 %）會縮放整個應用——按鈕、圖示、停靠欄、文字——適合遠處的螢幕。*(2.988.0)*
- **✨ 照片完整遵循提示詞；以透明背景傳送到影像編輯器** — 有提示詞時，✨ 照片和 ✏ 編輯（Sketcher）會在模型周圍加入提示詞中的地點、場景、天氣以及其他人物或物件（模型的形狀和鏡頭不變）；→ 影像編輯器以透明背景傳送 Sketcher 視圖。*(2.989.0)*
- **✨ 照片把提示詞中的地點放到模型周圍** — 有提示詞時，空白背景會被提示詞描述的地點取代（「站在公園裡的女人」就會得到公園），而不是純白背景；你自己設定的背景 / 天空保持不變。*(2.990.0)*
- **✨ 照片保留你的參考圖** — 單張參考圖會完整傳送給編輯模型（不再裁切成小圖塊），把它的地點和風格放到模型周圍。*(2.991.0)*
- **✨ 照片：不再是灰色背景** — 類型為 environment 的參考圖：把模型直接畫進那張圖，再做成一張真實照片；有提示詞或其他類型的參考圖時，模型周圍的灰色被塗成綠色，由同一個編輯模型在遮罩下重新填充（第二步），地點來自提示詞、氛圍來自參考圖——模型本身的像素保持不變。*位置：* Sketcher ▸ ✨ 照片。*版本：* 2.993.0
- **⤓ 把 Daz 內容匯入資料庫資料夾** — 在 DAZ Library 停靠面板中：新建帶 Daz 目錄結構的資料庫資料夾（或為現有資料夾加上結構），加入放產品 zip 的資料夾，找出所有 zip（含子資料夾）並查看內容，再解壓到 Daz Studio 預期的位置（去掉 Content/ 和外層資料夾，打開 zip 裡的 zip，已有檔案除非選擇取代否則保留）。不能取代 Daz Studio 的 Install Manager——用於輕量任務。*位置：* Sketcher ▸ 📚 DAZ Library ▸ ⤓。*版本：* 2.993.0
- **⛰ 全景深度（PaGeR）——僅限非商業用途** — 在 🌐 全景 3D 中按 ⛰ Depth，讀取 360° 全景的形狀（以公尺為單位的深度、天空、表面法線），全景依這個形狀包圍你：可以在其中走動，👓 VR 檢視變成真正的立體；還會產生供 VR World 和 VR 播放器使用的上下立體 360，以及可走入的網格（.glb）。首次使用時下載（外掛）。PaGeR 的權重為 CC BY-NC 4.0：僅限非商業用途。*位置：* 圖片預覽 ▸ 🌐 全景 3D ▸ ⛰ Depth；設定 ▸ 外掛。*版本：* 2.994.0
- **✨ Photo / ✏ Edit (Sketcher)：同一規則、結果檢查、可同時多張** — 兩個按鈕用同一種方式產生照片（模型自帶的背景保留；environment 參考圖 = 把模型放進那張圖；其他情況，無論有無文字，都把模型周圍的灰色填成真實場景）。如果照片回傳時仍像灰色 3D 人體模型，會再產生一次；場景仍有灰色或綠色時會再填一次。產生中再按一次即加入佇列（按鈕顯示數量）。模型輪廓現在來自剪影算圖，因此在真實顯示卡上填充也能執行。*位置：* Sketcher ▸ ✨ Photo；提示詞面板 ▸ ✏ Edit (Sketcher)。*版本：* 2.995.0
- **✨ Photo / ✏ Edit (Sketcher)：每步只做一件事，每步都檢查** — 第 1 步只把模型變成真實照片（灰色背景保持不變；類型為 person / clothing / object 等的參考圖用於模型外觀）；第 2 步只做場景（用文字或 *style* 參考圖填充灰色，或把模型去背放到 *environment* 參考圖上，只融合邊緣）。如果某步照搬了參考圖或仍是灰色人體模型，會不帶參考圖再做一次；填充太平淡會再填一次；仍失敗的部分以 ⚠ 顯示。*位置：* Sketcher ▸ ✨ Photo；提示詞面板 ▸ ✏ Edit (Sketcher)。*版本：* 2.996.0
- **附加元件自己準備所需的 Python** — 🦴 Rig it（UniRig：僅限 Python 3.11）、⛰ Panorama depth 和 👗 Garment designer（3.10 - 3.12）在應用程式自帶的 Python 合適時直接使用；否則尋找本機上其他合適的 Python（py 啟動器、常見安裝資料夾）；再沒有就把 uv 裝進應用程式的 runtime 資料夾，由它把該版本 Python 下載到那裡。只有全部失敗時才停止安裝，並說明如何解決。*位置：* Settings ▸ Add-ons ▸ Install。*版本：* 2.997.0
- **✨ Photo：圖庫只顯示最終照片** — 各步驟自己的圖片（第 1 步、第 2 步、重試）在照片完成後移出圖庫；最終照片放入圖庫和 Image assets。*位置：* Sketcher ▸ ✨ Photo；提示詞面板 ▸ ✏ Edit (Sketcher)。*版本：* 2.998.0
- **👤 Make this person 與 ✨ Photo 的角度修正** — References 面板中的 👤 把類型為 person（身體）的參考圖和臉部特寫做成 Sketcher 中的 Genesis 9 角色（擬合參數，或 Shift = 掃描＋包覆），之後 ✨ Photo 不再傳送這些圖片（頭部已帶有那張臉）；當相機看到角色臉部偏離正面超過 40° 時，也會不傳送臉部參考圖。*位置：* References 面板 ▸ 👤；Sketcher ▸ ✨ Photo。*版本：* 2.999.0
- **🙂 用臉部特寫做出真正的 3D 頭部** — 🙂 Head ▸「用特寫做 3D 頭部」：3D 引擎把特寫變成 3D 形狀，放到角色頭上，只讓頭部貼合它（頸部過渡，眼睛/牙齒/舌頭不動）——儲存為自訂形變，臉部再繪製上去。按 Shift 使用 👤 Make this person 時會用這個。*位置：* 🧭 DAZ Explorer ▸ 📷 Body from a photo ▸ 🙂 Head；References ▸ 👤（Shift）。*版本：* 3.0.0
- **💾 Save song（Edit Booth）與 SoulX / Seed-VC 修復** — 時間軸的 💾 Save song 把所有圖層（效果、自動化、關鍵影格、限幅器）混成一首 MP3（320 kb/s）或 WAV（16 位元），存入 Sound assets 和圖庫，並複製一份到下載資料夾；🎤 Sing in my voice 的安裝為 Numba 把 NumPy 保持在 2.4 以下，並檢查 Seed-VC 自己的 inference.py。*位置：* 🎛 Edit Booth ▸ 時間軸 ▸ 💾 Save song；Settings ▸ Add-ons ▸ 🎤 Sing in my voice。*版本：* 3.1.0
- **🆕 New／🧹 Clear（Edit Booth 時間軸）** — 🆕 New 開始一首新歌：帶四個新圖層的空時間軸，尚無名稱（💾 Save 時命名；舊歌保持已儲存的樣子）。🧹 Clear 刪除所有片段、關鍵影格、自動化點和標記，但保留圖層、速度和名稱。兩者都會先確認，↶ Undo 一步即可復原。*位置：* Audio docker 的 🎹 Edit Booth 分頁 ▸ 時間軸工具列。*版本：* 3.10.0
- **🤗 Hugging Face downloads（hf_xet）** — 位於 Settings ▸ Add-ons 的第一項：把 hf_xet 裝進應用程式的 Python 和每個附加元件的 Python 環境，讓以 Xet 儲存的 Hugging Face 模型下載更快、可續傳，而不是退回一般 HTTP；之後安裝的附加元件會自動帶上它。*位置：* Settings ▸ Add-ons ▸ 🤗 Hugging Face downloads。*版本：* 3.3.0
- **🔑 PlatoKeys — 為風格換用更輕的文字編碼器** — Basic Settings ▸ Text encoder（圖片與影片各一個，首項為 Style's own）列出 ComfyUI 中有 PlatoKeys 金鑰可對應到某風格的文字編碼器；選取後 MiniMax H3、MOSS-Image、Krea 2、Z-Image 的算圖會載入它（如 Qwen3.5-2B）取代原編碼器，由 Patch CLIP (Plato Key) 節點對應 — 更快、更省顯存；沒有金鑰的風格維持原樣。Settings ▸ Add-ons ▸ 🔑 PlatoKeys 安裝節點、Qwen3.5-2B、公開金鑰及 bitGen 更新版 Viggle Remake 節點。*位置：* Basic Settings、Settings ▸ Add-ons。*版本：* 3.4.0

### 雷射切割和雕刻

- **雷射刀路和 G-code** — Laser 面板：GRBL 或 Marlin 機器設定，每個圖層一個操作（Line 切割 / 劃線、Fill 填充線、Offset fill、Image 光柵雕刻 - 抖動、閾值或灰度），圖片圖層按中心線或輪廓描摹，用 ControlNet 前處理器從圖片生成線稿，帶時間和距離的刀路預覽，G-code 儲存到專案中。*Where:* Image editor ▸ Window ▸ Laser. *Since:* 2.803.0
- **通過 USB 或 Wi-Fi 傳送到雷射機** — Laser 面板連線機器（USB 序列埠或 Wi-Fi / TCP，由 bitGen 的伺服器保持，桌面應用中也可）：回原點、解鎖、走邊框、開始（先確認）、暫停 / 繼續、始終可用的 STOP、主控台；為自帶雷射軟體的機器匯出 SVG + PNG。*Where:* Image editor ▸ Window ▸ Laser. *Since:* 2.804.0

## 橋接

與 Blender、Daz Studio 和 Unreal Engine 5.8 的即時連線，全部在同一臺電腦上執行。

### Blender

- **Blender 附加元件** — Blender 側邊欄中的 bitGen 分頁：將場景或所選內容以 glTF 傳送（或作為 3D 圖層傳送），即時連線會在每次儲存時重新發送，還可將專案的 3D 模型匯入 Blender。 *Where:* Blender 的側邊欄 (N)。 *Since:* 2.385.0
- **將場景渲染為真實畫面** — 通過攝影機渲染 Blender 佈局，再由帶 3DREAL 的 LTX 2.3 將其轉為照片級真實畫面。 *Where:* 附加元件的 Render scene 按鈕。 *Since:* 2.402.0
- **預覽畫布中的 .blend** — 在時間軸畫布上開啟 .blend：通過其攝影機或自由檢視觀看，選擇、移動、設定關鍵影格、複製、隱藏和刪除物件。 *Where:* 畫布工具中的 Blender 按鈕。 *Since:* 2.403.0
- **區段與儲存** — 設定 In 和 Out 點，可僅在 bitGen 中儲存、儲存回原檔案，或儲存為新檔案。 *Where:* .blend 預覽的 Properties。 *Since:* 2.403.0
- **從預覽渲染為真實畫面** — 渲染該區段，並將一個 LTX 2.3 3DREAL 任務加入佇列。 *Where:* .blend 預覽。 *Since:* 2.403.0
- **新增模型** — 將專案中的 3D 模型新增到開啟的場景。 *Where:* .blend 預覽的 Properties。 *Since:* 2.404.0
- **預覽中的姿勢** — 轉動人物的骨骼；儲存和渲染時，Blender 會為該姿勢設定關鍵影格。 *Where:* .blend 預覽的 Pose 部分。 *Since:* 2.461.0
- **送到影像編輯器** — 以目前姿勢和檢視將場景作為 3D 圖層傳送。 *Where:* .blend 預覽。 *Since:* 2.461.0
- **從 Blender 圖層的場景 Generate + 即時 Blender 圖層** — 選取 Blender 圖層後 ✨ Generate 會用它的場景、提示詞和 References 面板的圖片生成圖片（編輯模型，或按場景強度使用圖片風格）；選取該圖層會再次開啟場景，選取其他圖層則關閉。*Where:* 影像編輯器 ▸ 🟧 Blender 分頁 + 提示詞面板。*Since:* 2.806.0
- **隱藏 / 刪除橋接圖層時關閉其橋接** — 隱藏或刪除 Blender、3D（Daz / Blender）或 Unreal 圖層時，會關閉其在影像編輯器和時間軸中的場景 / 即時檢視（Blender 程序結束，Unreal View 停止，Daz 中等待執行的命令被丟棄）。 *Where:* 影像編輯器的 Layers（👁 / 刪除），時間軸的圖層. *Since:* 2.618.0
- **🟧 影像編輯器的 Blender 選單** — 新建場景（Blender 建立空場景）、開啟、儲存、把 .glb / .gltf 模型匯入開啟的場景，以及最近 5 個場景；每項都在畫布上開啟場景工具，成為新的 Blender 圖層；Blender 圖層的設定在屬性底部。*Where:* 影像編輯器頂部的 🟧 ▾，檔案 ▸ 🟧 新建 / 開啟 Blender 場景…。*Since:* 2.851.0
- **🟧 Blender 技能** — ✨ 用 AI 建模：LLM 藉助 Blender 技能表編寫 Blender 腳本，執行前顯示並檢查（不讀寫檔案、不聯網、不執行程式），在場景副本上無視窗執行，錯誤由 LLM 修復，預覽 + QA，作為 Blender 圖層開啟；🧰 Blender 工具：LOD、UV 打包、烘焙貼圖、遊戲引擎匯出、卡通風格、時間段、天氣、轉檯、QA（Blender 5.2+，blender-skills MIT） *Since:* 2.855.0

### Daz Studio

- **bitGen Bridge 腳本** — 將動畫渲染為真實畫面、將一幀渲染為圖片、將場景作為 3D 傳送以開啟或合併，或將人物作為 3D 模型傳送。 *Where:* Daz Studio 的 Scripts > bitGen。 *Since:* 2.405.0
- **Merge 對話方塊** — 選擇要合併到目前場景中的人物、燈光和攝影機，以及場景攝影機和幀範圍。 *Where:* bitGen 中，Daz 場景傳入時。 *Since:* 2.405.0
- **作為 3D 圖層的 Daz 場景** — 傳送場景，並在影像編輯器中將其作為 3D 圖層開啟。 *Where:* bitGen Bridge > Scene。 *Since:* 2.460.0
- **即時連線（實驗性）** — bitGen 直接在 Daz Studio 中移動攝影機和調整姿勢。 *Where:* Daz Studio 的 bitGen Live Link、3D 分頁、時間軸的 Pose 部分。 *Since:* 2.461.0

### Unreal Engine 5.8

- **bitGen Bridge 外掛** — 一個純 Python 的 Unreal Editor 外掛，列出專案的關卡、Level Sequence、攝影機、MetaHuman 和動畫，只響應本機的請求。 *Where:* 專案的 Plugins 資料夾。 *Since:* 2.472.0
- **Unreal 設定** — 埠、"alpha is inverted" 開關、Test connection 以及外掛的安裝說明。 *Where:* Settings > 3D > Unreal Engine。 *Since:* 2.472.0
- **影像編輯器中的 Unreal 圖層** — 通過關卡中某臺攝影機看到的關卡畫面，或目前的關卡視口畫面，作為圖片圖層。 *Where:* CAD 工具列的 Unreal 分頁，Layer > New Unreal Layer。 *Since:* 2.472.0
- **影像編輯器中的 MetaHuman 圖層** — 處於某個動畫某一時刻姿勢的 MetaHuman，可按面部、半身或全身取景，可轉向，背景透明。 *Where:* Unreal 分頁，Layer > New MetaHuman Layer。 *Since:* 2.472.0
- **Unreal 分頁** — 微調攝影機的轉動、傾斜、推拉和視野（或人物的轉向、姿勢時間和取景），使用目前視口，重新渲染。 *Where:* Properties 中該圖層的 Unreal 分頁。 *Since:* 2.472.0
- **時間軸上的 Unreal 圖層** — 一個 Level Sequence，或通過攝影機拍攝、時長由你指定的關卡畫面，由 Movie Render Queue 按時間軸的尺寸和幀率渲染。 *Where:* 時間軸的 Unreal 分頁。 *Since:* 2.472.0
- **時間軸上的 MetaHuman 圖層** — 在透明背景上播放動畫的 MetaHuman，疊加在其他圖層之上。 *Where:* 時間軸的 Unreal 分頁。 *Since:* 2.472.0
- **Unreal 攝影機** — 你自己的攝影機，其時間、位置、轉向和視野關鍵影格取自 Unreal 的視口或攝影機，通過關卡渲染。 *Where:* 時間軸的 Unreal 分頁。 *Since:* 2.472.0
- **重新渲染** — 每個片段都會記住自己的生成方式，在 Unreal 專案或關鍵影格更改後重新渲染。 *Where:* Unreal 分頁。 *Since:* 2.472.0
- **Unreal 攝影機工具** — 在場景中移動 Unreal 或 MetaHuman 圖層的攝影機：拖曳環繞，按 Ctrl 環顧，按 Shift 平移，按 Alt 滾轉，滾輪推拉，Ctrl+滾輪縮放；拖曳時顯示小尺寸預覽。 *Where:* 影像編輯器的 UNREAL 分頁，Camera。 *Since:* 2.475.0
- **Camera 分頁** — 鏡頭預設（18-200 mm、微距、變形寬銀幕、自訂），焦距與視野聯動，膠片背尺寸、光圈值和對焦距離（景深，點選對焦），曝光（EV），位置及滾轉 / 俯仰 / 偏航，可從 Unreal 視口讀取或寫回。 *Where:* Properties，Window > Unreal Camera。 *Since:* 2.475.0
- **時間軸攝影機的鏡頭** — Unreal 攝影機渲染所用的焦距、光圈值、對焦和曝光。 *Where:* 時間軸的 UNREAL 分頁，Keys。 *Since:* 2.475.0
- **Unreal 燈光** — 點光源、聚光燈、矩形光（柔光箱）、太陽光和天空光，可設顏色或色溫、強度、照射範圍、光錐、尺寸、體積散射和陰影；預設（三點布光、黃金時刻、夜晚街道、霓虹、柔光箱）。 *Where:* 影像編輯器的 Lights 分頁，UNREAL > Lights & Fog。 *Since:* 2.476.0
- **霧與體積霧** — 指數高度霧（密度、衰減、顏色、起始距離）與體積霧（反照率、消光、距離），以及霧預設。 *Where:* Lights 分頁，時間軸的 Lights & Fog。 *Since:* 2.476.0
- **燈光工具** — 每盞燈在圖片上顯示為一個標記：拖曳可在畫面上移動，Shift-拖曳拉近或推遠，Alt-拖曳調整其朝向。 *Where:* 影像編輯器的 UNREAL 分頁，Lights。 *Since:* 2.476.0
- **時間軸上的燈光** — 為 Unreal、MetaHuman 或 Unreal 攝影機片段設定同樣的燈光和霧，或將影像編輯器中的燈光和霧帶過來。 *Where:* 時間軸的 UNREAL 分頁，Lights & Fog。 *Since:* 2.476.0
- **載入 UE 專案** — 選擇一個 Unreal 專案資料夾，bitGen 會放入（或更新）bitGen Bridge 外掛，啟用所需外掛，並以該專案重新啟動 Unreal。 *Where:* 選單列中的 🎮. *Since:* 2.513.0
- **📺 Unreal 檢視** — 所選 Unreal / MetaHuman 圖層（影像編輯器）或 Unreal 片段（時間軸，位於播放頭處）的攝影機畫面，即時來自 Unreal；S / M / L、⏸、⚡ 讓 Unreal 在 bitGen 後臺保持流暢。Unreal 必須保持執行，但無需位於前臺。 *Where:* 影像編輯器（有 Unreal 圖層時開啟）；時間軸 UNREAL ▸ View ▸ 📺 Unreal View。 *Since:* 2.590.0 (bitGen Bridge 1.5.0)

## 辦公：文件、試算表、簡報和郵件

在同一個工作室裡寫作、排版、計算、演示和處理郵件，由你自己的 AI 協助。

### 文件和桌面排版

- **頁面與文件匯出** — 影像編輯器可製作多頁文件（A3 - A6、Letter、Legal、Tabloid、卡片、DL、自訂尺寸；縱向 / 橫向；72 - 300 dpi），每頁都有自己的圖層和復原歷史；Pages 清單可新增、複製、移動、重新命名和刪除頁面；Page setup；所有頁面及其圖層可匯出為 PDF（形狀為路徑，文字為真實文字，每個圖層是一個 PDF 圖層）、.ai、SVG 頁面或用於 .cdr 的包；.bgi 會儲存所有頁面。*Where:* Image editor ▸ File ▸ New Document with Pages…, Window ▸ Pages, File ▸ Export ▸ Document. *Since:* 2.799.0
- **主頁、頁碼和對頁** — 主頁的圖層（頁首、頁尾、標誌、背景）顯示在每個使用它的頁面下方，可分配給所有 / 奇數 / 偶數頁；文字中的 {page} / {pages} / {name} 自動生成頁碼（1、i、I、a、A，可從任意數字開始），# 新增頁碼；對頁以跨頁顯示並可按跨頁匯出；主頁作為自己的圖層匯出；.bgi 會儲存它們。*Where:* Image editor ▸ Window ▸ Pages. *Since:* 2.800.0
- **連結文字框和文字繞排** — 段落文字從一個框流向另一個框、從一頁流向另一頁（＋ Frame、＋ Next page、Edit Story、Unlink），在任何框中輸入都會進入文章；文字帶間距繞排形狀（沿輪廓）和圖片；作為真實文字逐行匯出；.bgi 會儲存它們。*Where:* Image editor ▸ Properties ▸ ⛓ Text flow / ☐ Text wrap, Layer ▸ Text Flow. *Since:* 2.801.0
- **印刷就緒 PDF** — 匯出時帶出血（邊緣內容延伸到裁切線之外）、裁切和套準標記、頁面資訊、TrimBox / BleedBox / MediaBox、CMYK 顏色和圖片（銅版紙 / 非塗布紙 / 新聞紙）以及嵌入字型。*Where:* Image editor ▸ File ▸ Export ▸ Document ▸ Print-ready. *Since:* 2.802.0
- **文書處理文字** — 像文書處理軟體一樣輸入的文件框：段落樣式（正文、標題、副標題、標題 1-3、引用、程式碼）、字型、字號、加粗 / 傾斜 / 底線 / 刪除線、下標 / 上標、顏色、突出顯示、含兩端對齊的對齊方式、行距、段前 / 段後間距、項目符號、編號、縮排；文章以整行在框之間流動；檔案 ▸ 新建文字文件… 隨文字增加自動新增頁面。*Where:* 影像編輯器 ▸ 文件文字工具 (T) / 檔案 ▸ 新建文字文件…。*Since:* 2.811.0
- **文件文字中的表格** — 插入表格（行、列、標題行），Tab 在儲存格間移動（在最後一格新增一行），插入 / 刪除行和列，合併 / 拆分儲存格，標題行在每頁重複，邊框（所有 / 外側 / 無），儲存格底紋，儲存格對齊，拖曳列寬；長表格以整行延續。*Where:* 影像編輯器 ▸ 文件文字工具 ▸ ▦ Table ▾ / 右鍵點選儲存格。*Since:* 2.812.0
- **每頁頁碼 + 多頁檢視** — Page Numbers…：格式（Page {page} of {pages} 等）、編號樣式與起始頁碼、位置、字型、字號、顏色 - 放在主頁上，因此每一頁（包括之後新增的頁面）都顯示自己的頁碼；檢視 ▸ Pages: One / Two / Many - 頁面並排或以網格顯示，點選即在原位置來到前面。*Where:* 影像編輯器 ▸ Pages 面板的 # / 檢視 ▸ Pages。*Since:* 2.813.0
- **Word 檔案 (.docx) 匯出與匯入** — 檔案 ▸ 匯出 ▸ Word 文件 (.docx)…：文件文字連同段落樣式、字型、粗體 / 斜體 / 下劃線、顏色、連結、對齊、間距、清單和表格（列寬、標題行、合併儲存格、底紋、邊框），頁面大小、取自第一個文字框的頁邊距、主頁文字作為頁首 / 頁尾（使用 Word 自己的頁碼域）；檔案 ▸ 📂 開啟 Word 文件 (.docx)… 把它作為新的文字文件開啟。*Where:* 影像編輯器 ▸ 檔案。*Since:* 2.814.0
- **文件文字中的批註和腳註** — 為選取詞語 💬 新建批註 (Ctrl+Alt+M)，批註清單（作者、時間、詞語；編輯、解決、刪除），檢視 ▸ 顯示批註；¹ 腳註 (Ctrl+Alt+F) 按文章順序編號，畫在顯示其編號的文字框底部，雙擊編輯；兩者都作為真正的 Word 批註 / 腳註匯出，並能匯入回來。*Where:* 影像編輯器 ▸ Document Text 工具列。*Since:* 2.815.0
- **文件文字中的郵件合併** — «» 合併 ▾：📇 資料來源…（.csv / .tsv / 貼上的行），«» 插入合併域…（«Field»，輸入時為一個整體），用 ◀ / ▶ 切換記錄的預覽結果，🖨 完成併合併… - 包含所有記錄的一個 Word 文件、每條記錄一個 Word 文件（.zip，按模式命名），或 Word 郵件合併文件 + 其 .csv；全部記錄或某個範圍。*Where:* 影像編輯器 ▸ Document Text 工具列。*Since:* 2.816.0
- **🖼 AI 的圖放在正文中、試算表作為資料** — ✨ 用 AI 撰寫 會把每個圖表 / 圖片放在討論它的段落之後，其圖層跟隨正文進入下一個框架或下一頁，並在新寬度下清晰重繪；選取 WP 圖層時給出的 .xlsx / .csv 就是資料（工作表以儲存格行的形式）；Word 匯出會把圖作為圖片帶上。*Where:* 影像編輯器 + 提示詞停靠欄。*Since:* 2.838.0
- **🖼 在正文中移動圖、圖放在正文旁邊** — 用移動工具拖曳文件中的圖會移動它在正文中的位置（一步復原）；◧ / ◨ 把它放在正文旁邊並讓正文圍繞，＋ / － 調整寬度，▭ 恢復整欄寬；說明文字始終在圖下方。*Where:* 影像編輯器。*Since:* 2.839.0
- **🖼 開啟 Word 檔案時帶上圖片；WP 框架的邊緣就是頁邊距** — 開啟的 .docx 中的圖片作為正文中對應位置的圖帶入（替代文字 = 說明）；拖曳 WP 框架的邊緣會改變整篇文章該側的頁邊距（顯示毫米，一步復原）；圖層 ▸ 📏 WP 頁邊距… 以毫米輸入。*Where:* 影像編輯器。*Since:* 2.840.0
- **▦ 可選擇、刪除、調整大小和設定樣式的表格** — ⊞ 選擇整個表格；Del 刪除（Ctrl+Z 恢復），◢ 調整大小，🎨 表格樣式設定寬度、對齊、邊框、內邊距、顏色和條紋行；每行每列都可拖曳邊緣調整大小。*Where:* 影像編輯器中的 WP 圖層。*Since:* 2.847.0
- **✨ 用 AI 建立** — LLM 按你的描述撰寫文件、故事、傳單、三折宣傳冊、名片、網站或發票，bitGen 在真實頁面（A4、A4 橫向、90 × 55 mm、網頁）上排版成可編輯的圖層，需要時還用你的影像風格生成圖片；絕不編造你的名稱、價格和聯絡方式。*Where:* 檔案 ▸ ✨ 用 AI 建立…、工具列的 ✨、提示詞停靠窗。*Since:* 2.849.0
- **對齊選取的表格** — 用 ⊞ 選取的表格可在框內左 / 置中 / 右對齊：框上的 ⯇ ↔ ⯈、Ctrl+L / E / R 或對齊按鈕。*Where:* 影像編輯器的 WP 圖層。*Since:* 2.851.0

### 試算表

- **▦ 試算表** — 由多張工作表組成的工作簿，公式在輸入時重新計算（SUM、IF、VLOOKUP、XLOOKUP、SUMIFS、日期、文字——約 50 個函式），點選儲存格即可把地址放進公式，填充柄複製公式並延續序列，複製 / 貼上（也可貼上其他程式的表格），插入 / 刪除行和列時公式隨之調整，數字格式，粗體 / 顏色 / 邊框 / 合併，排序、篩選、凍結、自動求和、工作表之間的引用、復原；以 .bgs 檔案儲存在專案中。*Where:* 頂部欄的 ▦。*Since:* 2.822.0
- **▤ 設定儲存格格式（試算表）** — Ctrl+1 / ▤ 格式… / 右鍵：數字（常規、數值、貨幣、會計專用、日期、時間、百分比、分數、科學記數、文字、特殊、自訂——帶分節、顏色、條件、累計時間的真正數字格式程式碼）、對齊（縮排、跨列置中、分散對齊、自動換行、縮小字型填充、合併、文字方向、方向刻度盤 / 豎排）、字型、邊框（13 種線條、預置、對角線、可點選的預覽）、填充（調色盤、雙色漸層、17 種圖案）、保護（鎖定 / 隱藏 + 保護工作表）；只應用更改的專案。*Where:* ▦ 試算表。*Since:* 2.823.0
- **✨ 試算表儀表板、Excel 檔案、圖表** — ⤒ 匯入 / ⤓ 匯出 .xlsx（值、公式、數字格式、外觀、合併、列寬、凍結窗格）和 CSV；📊 圖表（柱形、條形、折線、面積、餅圖、圓環、散點）可拖曳、調整大小並隨工作簿儲存；✨ 儀表板：LLM 讀取列（不是行）並規劃關鍵數字、帶圖表的細分和趨勢——bitGen 用即時公式搭建，並把資料格式化為表格（沒有 LLM 時根據資料本身的形態）。*Where:* ▦ 試算表。*Since:* 2.824.0
- **✨ 試算表儲存格中的 AI** — ✍ 根據文字編寫公式（填入前先計算，可向下填充）、💡 解釋公式（目前讀取的內容 + 通俗說明）、🪄 按範例填充（Ctrl+E：由 bitGen 自己找規則——詞、符號之間的部分、大小寫、首字母縮寫——否則用 LLM 的公式，且必須能得出每個範例，再不行則由 LLM 填值並註明是推測）；新增 33 個函式（PROPER、TEXTJOIN、MAXIFS、SUMPRODUCT、EOMONTH、SWITCH …）。LLM 看到的是列，不是行。*Where:* ▦ 試算表 ▸ ✨ AI ▾。*Since:* 2.825.0
- **▦ 新增 70 多個試算表函數（與 Excel 相同）** — 日期和時間：TIME、SECOND、DAYS、DAYS360、WEEKNUM、ISOWEEKNUM、WORKDAY、NETWORKDAYS（可指定假日）、YEARFRAC、DATEVALUE、TIMEVALUE（日期是天數：=A1+7 加一週，=B1-A1 計算天數）；數學：TRUNC、SIGN、PI、EXP、LN、LOG、LOG10、RAND、RANDBETWEEN、MROUND、QUOTIENT、GCD、LCM、FACT、EVEN、ODD、SUMSQ、三角函數；統計：STDEV / VAR（.S / .P 及舊名稱）、MODE、PERCENTILE、QUARTILE、AVERAGEA、COUNTUNIQUE；文字：CHAR、CODE、UNICHAR、UNICODE、CLEAN、TEXTBEFORE、TEXTAFTER、FIXED、DOLLAR、T、N；查閱：HLOOKUP、LOOKUP；邏輯：XOR、TRUE、FALSE、NA、ISEVEN、ISODD、ISLOGICAL、ISNONTEXT、ISERR；財務：PMT、IPMT、PPMT、FV、PV、NPER、RATE、NPV、IRR — 已依 Excel 官方範例核對。可在 ƒ▾ 和 ✨ AI 中使用。
- **▦ 試算表的輸入和填滿像 Excel 一樣** — 輸入公式時提示相符的函數名稱（↑ ↓，Tab 或點擊填入 NAME(），提示框顯示函數的引數並以粗體標示目前引數；F4 切換參照的 $（A1 → $A$1 → A$1 → $A1）；Ctrl+; 填入今天的日期，Ctrl+Shift+; 填入目前時間；填滿控點像 Excel 一樣延續數列 — 一個日期 → 之後的天，相差一個月的兩個日期 → 按月（月底保持月底），時間 → 每小時，Item 1 → Item 2（保留前置零），Jan → Feb，Mon → Tue，兩個以上數字 → 其趨勢，一個數字則複製（Ctrl：遞增）；公式中的陣列常數 {1,2,3;4,5,6}；ROW() / COLUMN()（本儲存格，或參照的列 / 欄）。寫成文字的日期（05-Dec-26、5 Dec 2026、Dec 5, 2026 …）也依日期計算。 *Where:* ▦ Spreadsheet。 *Since:* 3.42.0
- **📌 試算表常量——重複出現的金額** — 房租、工資、貸款：名稱、金額、每天 / 周 / 兩週 / 月 / 季度 / 年、開始日期、收入或支出、結束；從某天起的新金額不影響之前日期的原金額；⟳ 更新到最新 先顯示再按日期順序把每筆應記錄寫入帳本（餘額、防止重複記錄的 Ref、往前追加的金額勾選後更正），一步復原；公式中可用 =Rent / CONST("Rent", 日期)。*Where:* ▦ 試算表 ▸ 📌 常量。*Since:* 2.826.0
- **📌 Paid to——常量的付款夠付到哪一天** — 房租付到哪一天：帳本中的付款從開始日期起逐日抵扣（一天 = 每週 ÷ 7）；常量清單顯示已付到的日期、落後 / 提前的天數和欠款；帳本的 Paid to 列顯示每筆付款後的日期（即時 =PAIDTO()）；常量也可以由你自己記入付款（租客每次不同的付款）。*Where:* ▦ 試算表 ▸ 📌 常量。*Since:* 2.827.0
- **▦ 從提示詞停靠窗操作試算表** — 用 ＋ 附加 Excel / CSV 檔案即在試算表中開啟；說“create a dashboard”“format it”“received a payment of 540 for rent”“paid 80 for power yesterday”（received = 收入，paid = 支出——先顯示該行，再 ✔ 新增 按日期順序記入帳本）、“rent went up to 580 from 12/01/2027”“bring the ledger up to date”“explain this formula”…；普通聊天照常是聊天。*Where:* 提示詞停靠窗 + ▦ 試算表。*Since:* 2.828.0

### 簡報

- **🎞 幻燈片** — 自己的簡報：幻燈片清單（拖曳重新排序）、7 種版式、6 種主題、帶專案符號的文字框、形狀、圖片（拖放 / 貼上）、吸附參考線、演講者備註、切換效果；▶ 全螢幕放映（F5）；儲存在專案中（.bgk），也可存為 PowerPoint（.pptx）。*Where:* 頂部欄的 🎞。*Since:* 2.831.0
- **🎞 幻燈片：演講者檢視、開啟 PowerPoint、匯出 PDF** — 🎤 觀眾視窗顯示幻燈片時，你的螢幕上有幻燈片、下一張、備註和計時器；⤒ 開啟 .pptx 檔案（文字、形狀、圖片、組合、備註、切換效果、版式位置）；⤓ PDF（幻燈片，或幻燈片 + 備註）；旋轉控點；來自相簿 / 素材的圖片。*Where:* 🎞 幻燈片。*Since:* 2.832.0
- **🎞 AI 製作幻燈片** — ✨ 根據主題或文字 / 大綱 / 檔案製作幻燈片（提示詞停靠欄的 LLM 規劃，帶演講者備註），圖片框用提示詞停靠欄的影像風格生成圖片，重寫 / 縮短 / 修正幻燈片，根據幻燈片寫演講者備註；在提示詞停靠欄中說“make slides about …”。*Where:* 🎞 幻燈片 ▸ ✨ AI ▾、提示詞停靠欄。*Since:* 2.833.0
- **🎞 幻燈片：表格、圖表、品牌主題** — ▦ 表格和 📊 圖表（柱形、條形、折線、面積、餅圖、圓環圖），編輯器可貼上試算表儲存格，與 PowerPoint 互通真正的表格 / 圖表並繪入 PDF；🎨 用你的顏色和字型或標誌生成品牌主題，為所有專案儲存。*Where:* 🎞 幻燈片。*Since:* 2.835.0

### 郵件

- **用你自己的 AI 處理郵件** — 通過 IMAP / SMTP 連線你自己的郵箱（無需註冊；密碼加密儲存在本機）：資料夾、清單、閱讀窗格（不執行腳本，網際網路圖片按需顯示）、附件；LLM 給每封郵件標記緊急 / 重要 / 普通 / 低並說明理由（新郵件 ✨ 自動標記，“對我重要的事”），總結郵件，起草回覆；寫信視窗的 ✨ 幫我寫 和 ✨ 改寫；傳送、草稿、帶附件轉發。*Where:* 頂端列上的 ✉。*Since:* 2.818.0
- **✉ 郵件：儲存的帳戶、多封郵件、搜尋、資料夾** — 登入成功的 ✓ 測試會儲存帳戶（關閉對話框也會儲存變更）；Ctrl / Shift+點選選取多封郵件，一次執行 🗑 ★ ● 和 📁 移動 ▾；把郵件拖曳到資料夾上；在 🔍 中按 Enter 在伺服器上搜尋整個資料夾（from: / to: / subject: / body:）；⤓ 較舊的郵件；＋ 新增資料夾；收件人 / 副本 / 密件副本提示你郵件裡的聯絡人。 *Where:* 頂欄的 ✉。 *Since:* 2.820.0

## 網站

在影像編輯器中設計頁面，或讓 AI 建立整個網站，然後編輯它、加上商店和預約，再發布上線。

### 建立網站

- **🌐 用你的頁面建網站** — 影像編輯器文件的每一頁都成為一個網頁；檔案 ▸ 🌐 建網站… 生成靜態網站或 PHP + MySQL 網站，由 AI 用你原樣的文字和圖片編寫每頁自適應的 HTML / CSS（經過檢查；否則用 bitGen 自己的排版）；PHP + MySQL 帶公共頁首 / 頁尾、儲存到 MySQL 的聯絡表單、schema.sql；預覽和 .zip。*Where:* 影像編輯器。*Since:* 2.843.0
- **🌐 幫我建網站** — 一句話（“幫我的麵包店建個網站……”），LLM 規劃頁面、文字、顏色、商店商品和預約服務；bitGen 把每個頁面排版成可編輯的圖層（首屏、帶照片的部分、聯絡方式、預約日曆），用你的影像風格生成圖片並建網站——帶商店、預約、聯絡表單和管理區的 PHP + MySQL，或普通 HTML；商品進入商店資料庫。*Where:* 影像編輯器，檔案 ▸ 🌐 幫我建網站…、網頁檢視的 ✨、提示詞停靠窗。*Since:* 2.852.0
- **🎬 主視覺影片和 🛒 商品圖片** — 幫我建網站可加入 5 秒首屏影片（你的影片風格，從首屏照片生成；在網站上靜音迴圈播放），🛒 商品圖片 用編輯模型（優先 Qwen Image Edit）、影像編輯器或檔案修改商店每個商品的圖片，然後重新生成網站 *Since:* 2.853.0
- **⤴ 將網站釋出到 GitHub** — 把最近一次生成的網站傳送到 GitHub 倉庫（不存在時建立為私有；只發送有變化的檔案，每次釋出一個提交），權杖加密儲存，inc/config.php 和 README.txt 永不傳送；主機用 Plesk ▸ Git 或可選的 FTP 工作流部署 *Since:* 2.854.0
- **🌐 生成到 www + ⤴ 釋出 www** — 建網站可把生成的網站放入專案的 www 資料夾（你的檔案和 inc/config.php 會保留），網頁編輯器把 www 釋出到 GitHub（只發送有變化的檔案，絕不傳送 inc/config.php） *Since:* 2.858.0
- **📤 把網站傳送到你的主機** — 通過 FTP / FTPS 把 www 資料夾直接傳送到 cPanel（GoDaddy 等）或 Plesk：✓ 測試、只發送改動的檔案、刪除的檔案會被移除、inc/config.php 只在主機上沒有時傳送（± 資料庫密碼，只寫入主機）、密碼加密儲存；cPanel 上網站的資料庫以 localhost 連線 *Since:* 2.860.0

### 網頁編輯器

- **🌐 網頁編輯器** — 專案 www 資料夾的停靠窗（專案 ▸ 新建 ▸ ☑ 網站 會連同網站各資料夾和初始頁面一起建立）：🗂 CRM（頁面、文章、商品 + 客戶、預約、訂單、留言）、✎ 所見即所得、</> 程式碼和 👁 預覽分頁，右側可摺疊的檔案面板 *Since:* 2.856.0
- **🧩 網頁技能** — 圖片 / 影片 / 音訊 / 3D 畫廊、主題、佈局、AJAX、帶分類的商品目錄、商品頁、購物車 + 結帳（在伺服器上計價，儲存到 CRM 的資料庫）和會員登入（密碼雜湊、CSRF、輸錯後等待）——＋ 連同檔案新增到開啟的頁面，或 ✨ 由 AI 用它們編寫一部分 *Since:* 2.859.0
- **📅 📰 📍 更多網頁技能** — 基於 CRM 預約日曆的預約元件（空閒時間在伺服器上再次檢查，進入 📅 預約）、來自 CRM 📰 文章的部落格 / 新聞頁、帶 OpenStreetMap 地圖的聯絡方式和進入 ✉ 留言的聯絡表單 *Since:* 2.861.0
- **🌏 網頁技能卡片也用你的語言** — 🧩 技能 卡片的名稱、說明、分組和提示跟隨語言下拉選單（日本語 / 简体中文 / 繁體中文） *Since:* 2.862.0
- **</> 網頁建構器的程式碼編輯器** — 行號、著色的標籤 / CSS / JS / PHP、標出並列出未閉合的標籤（點選即跳到那裡）、快速標籤和快速註釋的左側工具列、Ctrl+/ 註釋行 *Since:* 2.864.0
- **✨ 用 AI 編輯網站** — 網頁編輯器裡的提示面板：輸入或 🎙 說出要改什麼，LLM 把開啟的頁面（或僅所選部分）作為一次修改來改，可 ↶ 復原 *Since:* 2.865.0
- **◧ WYSIWYG 區塊 + 📱 手機 / 平板** — WYSIWYG 分頁的圖示工具列（畫廊 ▸ 圖片 / 影片 / 音訊 / 3D、日曆、預約表、商品圖片、分類 ▸、首屏、頁首、頁尾）、📱 讓頁面適合手機和平板、🖥 ▭ 📱 寬度、頂部欄的 ⇡ 自動隱藏 *Since:* 2.866.0
- **🎛 元素屬性** — 在 WYSIWYG 頁面上選取任何東西並設定樣式：尺寸、間距、每個角的半徑（或四個一起）、邊框、背景顏色 / 圖片 / 線性或徑向漸層、陰影 + 文字陰影、不透明度、文字 *Since:* 2.867.0

### 商店、預約和網站資料庫

- **🗄 由 AI 設計的資料庫（MySQL / MariaDB）** — 用於此專案、所有專案（bitGen 自己的 MariaDB，通過下載 / 取消框只下載一次，僅 127.0.0.1）或你自己伺服器上的資料庫；✨ 設計：LLM 以 SQL 編寫表、欄位、鍵、關聯、索引和檢視，先閱讀再 ▶ 執行（絕不刪除資料）；表 / 檢視、其行、SQL 框；在提示詞停靠欄說“為……建立一個數據庫”。*Where:* 頂部欄的 🗄 停靠欄。*Since:* 2.842.0
- **📅 網站預約日曆** — 把 📅 日曆拖到網頁上，它的資料表會立即在專案的 MariaDB 中建立。設定包括每次預約的時長、每個時段人數、可提前天數、提前通知、帶休息的營業時間和時區，每種物件都可單獨設定樣式（月份名稱、星期、日期、今天、可預約 / 約滿 / 過去的日期、時段、預約按鈕）。PHP + MySQL 網站讓訪客檢視空閒時段並預約（有防偽造提交的檢查，絕不重複預約）；📅 預約清單顯示訪客的預約。*Where:* 影像編輯器的網頁檢視 + 🌐 建網站。*Since:* 2.846.0
- **📅 任何頁面都能放日曆，預約功能完整** — 任何頁面上的列印月曆，或帶服務專案、緩衝時間、每天上限、確認、休息日、電子郵件，以及每次預約可檢視、加入日曆（.ics）或取消的連結的網站預約日曆。*Where:* 影像編輯器（WP 插入、網頁檢視、工具列）+ 🌐 建網站。*Since:* 2.847.0
- **🔐 網站管理後臺和 myadmin 資料庫** — 有預約日曆（或勾選了）的 PHP 網站都會有 /admin/：用設定金鑰建立所有者，登入（所有者 / 管理員 / 員工）密碼錯 5 次鎖定，登入記錄和審計日誌；確認 / 取消 / 電話新增預約，工作室再次上傳時保留休息日和營業時間；為獸醫 / 牙科 / 診所準備的客戶、寵物和病歷，員工，以及完整的商店（商品、規格、庫存、分類、訂單、付款、發票、優惠券、配送、評價、電子報）——沒有資料庫 myadmin 時自動建立（給主機用的 admin-schema.sql）。*Where:* 🌐 建網站、📅 日曆設定 ▸ 資料庫。*Since:* 2.848.0
- **🛒 網站商店** — PHP + MySQL 網站會有商品目錄（分類、搜尋）、商品頁（選項、庫存）、購物車（優惠碼、滿額免運費、含稅或另加稅）、結帳（銀行轉帳 / 取貨時付款）和每個訂單的專用頁面；下單時一次完成扣減庫存、新增客戶並給買家和商店發郵件。*Where:* 影像編輯器，檔案 ▸ 🌐 建網站… ▸ 🛒 商店；商品和訂單在 /admin/。*Since:* 2.850.0
- **🗄 網站的即時資料庫** — 網頁編輯器的 CRM 建立網站的資料庫（在這臺電腦或你的主機上），包含管理、商店、預約和聯絡表單的表，匯入專案的記錄並連結到它：客戶、預約、訂單和留言即時讀寫；inc/config.php 讓網站指向它（絕不寫入密碼） *Since:* 2.857.0
- **💳 商店結帳可刷卡支付** — Stripe Checkout：買家在 Stripe 自己的頁面上付款，只有當 Stripe 就該訂單和金額確認已付款時（返回時和經簽名的 Webhook），訂單才標為已付款，CRM 中記一筆付款；金鑰在應用中加密儲存，只寫入主機的 inc/config.php *Since:* 2.863.0
- **🗄 網頁建構器的資料庫管理** — 在分頁中管理網站的資料庫：表 + 檢視、每次 50 行、雙擊修改儲存格、＋ 行、🗑、⌨ SQL（危險語句先詢問）、⤓ CSV / SQL / 整個資料庫、⤒ .sql *Since:* 2.868.0

## 商務和會計

用你的企業資訊製作名片、信箋和印刷拼版，以及按傳統會計風格記帳。會計功能是新加入的，尚未經過測試：在依賴任何數字或進行申報之前，請先與你的會計師核對每一個數字。

### 企業資訊、名片和印刷

- **🧾 範本：發票、報價單、收據** — 檔案 ▸ 🧾 從範本新建…（內建的發票 / 報價單 / 收據或你自己的）和 🧾 填寫框：欄位、明細、✨ 讓 AI 填寫；金額、稅額和總計由 bitGen 計算，並按範本編號；也可在提示詞停靠欄說出來；含 {{fields}} 和 {{item.*}} 行的任意文件用 檔案 ▸ 💾 另存新檔範本… 儲存。*Where:* 影像編輯器 + 提示詞停靠欄。*Since:* 2.841.0
- **💳 用於名片、信紙、傳單和海報的業務資訊** — 圖像編輯器的 ✨ Create 會詢問公司、名字、職位、電話、電子郵件、網站、地址、服務、標誌、品牌顏色以及正面 / 背面的要求，並儲存（business/profiles.json）、原樣使用；新增 ✉ Letterhead（A4，附寫信用的 WP 框）和 🪧 Poster（A3）；標誌會放入。每個對話框右上角都有 ✕；選取圖形或文字會顯示 Properties。 *Where:* 圖像編輯器 ▸ ✨ Create With the AI。 *Since:* 2.875.0
- **💳 名片尺寸——卡紙或 PVC** — 名片的業務資訊對話框有 Card size ▾：按國家分的卡紙 / 紙（澳洲 90 × 55 mm、美國 3.5 × 2 英寸、英國 / 歐洲 85 × 55、日本 91 × 55、中國 90 × 54、東歐 90 × 50、方形、迷你），或帶圓角的 PVC CR80 / CR79 / CR90 / CR100；名片按該尺寸（300 dpi）製作，尺寸與資訊一起保存。 *Where:* 圖像編輯器 ▸ ✨ Create With the AI ▸ 💳 Business card。 *Since:* 2.876.0
- **📇 名片排版頁** — 開啟的名片在 A4 或 US Letter 上排滿（A4 上 10 張 90 × 55 mm），居中，頁邊有裁切標記，背面在第 2 頁並映象以便雙面列印，可選間隙和出血；生成 PDF 儲存到專案並下載，按實際尺寸列印。 *Where:* 影像編輯器 ▸ File ▸ 📇 Business Card Sheet…。 *Since:* 2.884.0
- **🖼 由你的文字生成名片背景** — 名片正面和背面的描述成為兩個背景的提示詞（提示詞面板的影像風格，只有背景圖案——文字和標誌作為圖層放在其上；PVC 卡保留圓角；☐ Backgrounds = 純色）；企業資訊框更寬，所有輸入框都在框內。 *Where:* 影像編輯器 ▸ ✨ Create ▸ 💳 Business card。 *Since:* 2.893.0
- **📇 更多名片列印方式** — 檔案 ▸ 📇 名片拼版… 可選版式：🖨 家用印表機拼版（A4 / Letter；出血取自卡片自身邊緣）、🏷 你的標籤 / 帶齒孔的卡紙（輸入尺寸並按名稱儲存 - 不使用廠商範本；尺寸不同的卡片會縮放放入）、🏭 印刷廠拼版（SRA3、SRA4、A3、12 × 18、13 × 19 英寸、小報或自訂；每張卡片都有出血、套準色裁切線、套準標記、作業資訊行）或 ✂ 每頁一張（設定成品框和出血框）；📋 清單每行一張（團隊成員的名字 - 每一列替換卡片上的文字，根據企業資訊或該行的樣子推測；可設份數）；多頁文件的每一頁可作為不同的卡片。*Where:* 影像編輯器 ▸ 檔案 ▸ 📇 名片拼版…。*Since:* 2.896.0
- **💳 企業資訊儲存在 MariaDB 中** — 企業資訊對話方塊的 🗄 儲存位置…：這臺電腦（一個檔案）、bitGen 自己的 MariaDB，或你的資料庫伺服器（在你的電腦之間共享）；✔ 儲存到那裡 會建立資料庫及其表（含標誌本身的企業資訊，服務和顏色每項一行）併發送這臺電腦上的資訊；儲存和刪除會立即傳送，⟳ 同步 取得其他電腦的更改（較新的副本優先）；資料庫沒有響應時更改在這臺電腦上等待，稍後傳送；會計、發票和名片讀取這臺電腦上的副本。*Where:* 影像編輯器 ▸ ✨ 建立 ▸ 💳 / ✉ / 📰 / 🪧 ▸ 🗄 儲存位置…。*Since:* 2.897.0

### 📒 會計（未測試）

- **📒 Accounts——帳簿** — 新的停靠窗，採用老式會計帳頁風格：收據、待付帳單和已開發票（附圖片 / PDF，GST 自動計算，部分付款），普通日記帳分錄，五種日記帳，分類帳，試算表，損益表，資產負債表，BAS GST 工作表（收付實現制或權責發生制），專案，待收 / 待付和逾期，澳大利亞會計科目表；每個企業一套帳簿。 *Where:* 頂欄的 📒。 *Since:* 2.877.0
- **✍ Accounts 中的發票和報價單** — 編寫報價單和發票（客戶、地址、郵箱、ABN；每行數量 × 單價），報價單狀態和有效期、轉為發票，🖨 列印或另存為 PDF 的符合 ATO 要求的稅務發票（你的 ABN、每行 GST、免 GST 的行、$1,000 或以上的買方），付款方式；業務資訊中的 ABN 校驗。 *Where:* 📒 Accounts ▸ ＋ 📝 Quote / ＋ 📤 Invoice we sent。 *Since:* 2.878.0
- **🧾 用影像編輯器製作的發票和報價單版式** — 影像編輯器的 File ▸ 🧾 Insert Field… 把欄位（你的企業、客戶、單據、合計——包括應付總額——和明細表）作為文字圖層放到頁面上，拖到該放的位置；儲存為發票或報價單模板，在 Accounts 的 Invoice / Quote layout ▾ 中選擇，🖨 用該單據的數字填好它。📒 Accounts 預設關閉——在 Settings ▸ Dockers 中開啟。 *Where:* 影像編輯器 ▸ File ▸ 🧾 Insert Field…；📒 Accounts ▸ Accounts。 *Since:* 2.879.0
- **✨ AI 讀取收據、CSV、列印 BAS** — 📒 Accounts 中的 ＋ ✨ Read a receipt…（照片、掃描件或 PDF）：你的視覺模型讀取供應商、ABN、日期、明細、合計和 GST，bitGen 核對（日期、合計、GST 約 1/11、ABN、科目），填好對話方塊供你核對並儲存；每個列表和報表的 ⤓ CSV；BAS 工作表 🖨 列印 / PDF。 *Where:* 📒 Accounts。 *Since:* 2.880.0
- **✉ 郵寄發票和 ⤺ 貸項通知單** — 發票 / 報價單 / 貸項通知單的 ⤓ PDF 檔案（bitGen 生成），✉ 在 ✉ Mail 中開啟附有 PDF、客戶郵箱、主題和正文的郵件，傳送後標記 ✉✓；⤺ 為發票開具貸項通知單（GST 登記時為 Adjustment Note），應用到發票或單獨退款，帳簿和 BAS 中作為減少調整。 *Where:* 📒 Accounts ▸ Documents。 *Since:* 2.881.0
- **🏦 銀行對帳單與對帳** — 匯入網上銀行的對帳單（澳大利亞銀行的 CSV、OFX / QFX、QIF，或貼上），與帳簿匹配（自動匹配唯一的相同金額，建議未結髮票 / 帳單和以前用過的帳戶），✚ 從一行建立付款、支出、銷售或轉帳，⚖ 用期末餘額檢查並 ✔ 對帳。 *Where:* 📒 Accounts ▸ 🏦 Bank。 *Since:* 2.882.0
- **🧾 稅務設定與 👷 工資發放** — 組織形式、BAS 頻率、GST、PAYG 預扣（工資帳戶、12 % 養老金）和 PAYG 分期預繳（T7 金額或 T2 比率）；工資發放生成日記帳（稅前、預扣稅、實發、養老金）；BAS 顯示 W1 / W2 / 4、T1 / T11 / T7 / 5A 和 8A / 8B / 9。不儲存稅號。 *Where:* 📒 Accounts ▸ 🧾 Taxes / ＋ 👷 Pay run。 *Since:* 2.883.0
- **💵 向 ATO 付款和支付養老金** — 💵 向 ATO 付款…用一條分錄把一個 BAS 期間記入帳簿（1A 從 GST Collected 扣除，1B 從 GST Paid 扣除，代扣的 PAYG、分期繳納、捨去的分，標籤 9 記入 ATO 帳戶），並記錄你付了多少 - 現在、以後或分次 - 或退稅；從不記兩次，也從不算作 GST 調整；💵 支付養老金…按人支付工資發放所欠的養老金；🏦 銀行標籤會把兩者與對帳單匹配。 *Where:* 會計 ▸ 💵 向 ATO 付款… / 💵 支付養老金…；BAS 標籤。 *Since:* 2.889.0
- **🏦 銀行附加功能：拆分、轉帳、規則** — ✚ Make… ▸ Split over several accounts 把對帳單上的一行記為每部分一行的收據或銷售（每行各自的 GST，顯示還需拆分的金額），勾選後則為無 GST 的日記帳，並按比例記住供下一行使用；你自己兩個帳戶之間的轉帳會根據另一份對帳單給出建議（↔），只建立一次並在兩份對帳單上都匹配——另一份對帳單稍後匯入時也會匹配；⚙ Rules… 列出記住的文字 → 帳戶 / 稅碼 / 拆分及待處理的行，✎ 更改（縮短為“officeworks”即可識別所有門店），🗑 刪除。 *Where:* 📒 Accounts ▸ 🏦 Bank。 *Since:* 2.892.0
- **👷 每人的年度付款彙總** — 按人彙總一個財政年度（7 月 1 日至 6 月 30 日）的發薪記錄：發薪次數、首次和最後一次、稅前工資、預扣稅、實發、養老金、合計；任何有發薪記錄的年度；🖨 每人一頁（或全部，先給年度合計）可列印或存為 PDF，⤓ CSV——帳簿記錄，不是申報（Single Touch Payroll）。 *Where:* 📒 Accounts ▸ 👷 Pay summary…。 *Since:* 2.893.0

## 交付與格式

把作品輸出：各種格式的影片、供其他編輯軟體使用的檔案，以及 bitGen 自己的專案檔案。

### 合成與匯出

- **合成** — 將時間軸合成為一部影片，儲存在專案資料夾中。 *Where:* 時間軸
- **匯出格式** — MP4 H.264、H.265、H.265 10-bit、H.264 10-bit 和 AV1；MOV ProRes 422 HQ、帶 alpha 的 ProRes 4444 和 DNxHR HQ；WebM VP9；GIF；WAV 和 MP3。 *Where:* Export 對話方塊。 *Since:* 2.407.0
- **一次合成，輸出所有格式** — 每種格式可單獨設定尺寸、重新構圖（裁切、加邊或模糊填充）、幀率和品質；預設包可一次新增多種格式。 *Where:* Export 對話方塊。 *Since:* 2.407.0
- **智慧重新構圖** — 生成直向或方形版本，裁切框跟隨主體移動。 *Where:* Export 對話方塊的適配選項。 *Since:* 2.413.0
- **HDR 輸出** — 10-bit 預設可輸出 HDR10、HLG 或 Rec.2020。 *Where:* Export 對話方塊。 *Since:* 2.417.0
- **顯示卡編碼器** — 在本機可用時使用 NVENC、Quick Sync、AMF 或 VAAPI。 *Where:* Export 對話方塊。 *Since:* 2.411.0
- **In / Out 匯出與單幀** — 僅匯出標尺上的選定範圍，或將標記處的幀匯出為 PNG。 *Where:* Export 對話方塊，Ctrl+Shift+E。 *Since:* 2.410.0
- **響度目標** — -14、-16、-23 或 -24 LUFS。 *Where:* Mix 對話方塊。 *Since:* 2.406.0
- **字幕輸出** — 燒錄進畫面，或在每部影片旁生成 .srt 檔案。 *Where:* Captions 對話方塊。 *Since:* 2.406.0
- **MP4 · 社交媒體匯出** — 生成 Facebook、Instagram 和 TikTok 可直接接受的檔案：H.264 High 8-bit、AAC 48 kHz 立體聲、恆定幀率、faststart、短邊最大 1080、無時間碼軌道；編碼後進行檢查（逐項顯示是否合格，9:16 影片超過 90 s 時另有提示）。社交媒體套裝可一次生成 9:16 Reels、4:5 資訊流、1:1 和 16:9。 *Where:* 時間軸的 📤 Export. *Since:* 2.597.0
- **🔏 內容憑證（C2PA）** — 在匯出的影片及由其產生的每種格式中寫入簽署的 C2PA 記錄：由 bitGen Studio 製作、時間、是否由 AI 產生（依片段判斷：應用程式的算圖還是你自己的影片，或手動設為是／否）；用你的憑證簽署，或用 C2PA 的測試憑證（可讀取，但顯示為不受信任）；支援 MP4、MOV、WAV、MP3、GIF 和圖片，WebM 保持原樣。 *Where:* 時間軸的 📤 匯出 ▸ 🔏 Content Credentials；設定 ▸ 附加元件 ▸ C2PA Tool。 *Since:* 3.30.0
- **Basic Settings 的 Format 中的 📱 社交媒體選項** — Reels / Stories 9:16、Facebook 資訊流 4:5、Square 1:1、Landscape 16:9 或渲染本身的比例：Aspect 隨之改變，完成的 MP4 在進入相簿之前會處理成適合 Facebook / Instagram / TikTok 的格式（使用 Export 預設的設定並經過檢查）。 *Where:* Basic Settings > Format（以及音樂影片的 Format）. *Since:* 2.600.0

### 與其他編輯軟體交換

- **Final Cut Pro 7 XML** — 片段、修剪、圖層、速度、運動、關鍵影格、不透明度、音量、字幕、標記，以及以 .cube LUT 形式儲存的調色；支援匯出和匯入。 *Where:* Exchange 對話方塊。 *Since:* 2.407.0
- **FCPXML 1.10** — 用於 Final Cut Pro X，雙向支援。 *Where:* Exchange 對話方塊。 *Since:* 2.414.0
- **EDL 與 OpenTimelineIO** — CMX3600 EDL（V1）和 OTIO，含標記。 *Where:* Exchange 對話方塊。 *Since:* 2.407.0
- **AAF** — 供 Avid Media Composer 和 Pro Tools 使用的剪輯版本。 *Where:* Exchange 對話方塊。 *Since:* 2.417.0
- **匯入時間軸** — XML 或 EDL 會作為新的命名時間軸開啟，片段按名稱匹配。 *Where:* Exchange 對話方塊。 *Since:* 2.407.0

### bitGen 自己的檔案

- **.bgi** — 影像編輯器的專案檔案，一個包含 XML 和 PNG 的 zip。 *Where:* 影像編輯器的 File 選單。 *Since:* 2.436.0
- **.bgv** — 一條時間軸，包含其每個圖層、片段、關鍵影格、效果、字幕、標記及巢狀時間軸，以 XML 格式儲存。 *Where:* 時間軸工具列。 *Since:* 2.436.0
- **.bgp** — 整個專案，可完全自包含，也可作為清單檔案。 *Where:* 選單列。 *Since:* 2.436.0
- **CAD 與 3D 檔案** — DXF 和 SVG 草圖；STL、glTF 和 STEP 實體。 *Where:* CAD 工具列。 *Since:* 2.464.0
- **VR 檔案** — VR 影片帶有球面後設資料以及播放器識別所需的檔名字尾。 *Where:* VR World 和 swap

### 指南

- **PDF 指南** — 分步說明，外加一頁彙總全部快捷鍵的速查表，採用 Studio 的深色主題。 *Where:* docs/bitGen-Studio-Guide.pdf。 *Since:* 2.391.1
- **宣傳冊** — 一份 3 頁的宣傳冊。 *Where:* docs/bitGen-Studio-Brochure.pdf。 *Since:* 2.392.0
- **功能參考** — 即本目錄：按領域列出每項功能（作用、位置、自哪個版本起），每次釋出都會重新生成。 *Where:* docs/bitGen-Studio-Features.pdf。 *Since:* 2.473.0
- **應用內幫助** — 時間軸和影像編輯器的幫助頁面。 *Where:* Help 按鈕。 *Since:* 2.380.0
- **中文和日文介面** — 主視窗自身的文字（按鈕、選單、面板標題、分頁、Settings、工具提示、提示資訊）可顯示為簡體中文、繁體中文或日文，通過選單列上的下拉選單即時切換；它與指南的語言是同一個設定，指南會按應用中顯示的樣子稱呼按鈕。Settings 已完整翻譯，包括其執行時輸出的狀態行（2.706.0），所有面板——影像編輯器、時間軸、Sketcher、SolidCraft、StoryBoard 等——連同其工具、面板和選單也已翻譯（2.707.0）；指南會按應用中顯示的樣子稱呼各編輯器的按鈕。 *Where:* 選單列上 ⊞ 左側的下拉選單。 *Since:* 2.705.0
- **中文和日文版指南與幫助** — 📖 Help 視窗、Ctrl+K 中的指南條目、❔ 幫助頁面、快捷鍵清單和 Guide PDF，提供簡體中文（中國大陸）、繁體中文（臺灣 / 香港，2.704.0）或日文版本；應用自身的按鈕保持英文，因此譯文用英文稱呼它們。若某一節的英文版較新，會註明這一點，並可一鍵切換到英文版。 *Where:* 📖 Help 或 ❔ 幫助頁面中的語言選擇器；docs/bitGen-Studio-Guide-zh-CN.pdf、-zh-TW.pdf、-ja.pdf。 *Since:* 2.703.0
- **語言包** — 除英文外，每種語言都是一個語言包：⤒ 從 .zip 安裝（先進行檢查；已有的語言會先詢問是否替換），✕ 移除，檢視每個語言包的翻譯進度（應用、指南、幫助、快捷鍵、功能）；⤓ 主語言包 - 全部英文內容並附 TRANSLATING.txt - 用於將 bitGen Studio 翻譯成新語言；⤓ 匯出以供翻譯 會返回語言包，補入較新的英文並保留其譯文。 *Where:* 設定 ▸ 語言。 *Since:* 2.715.0
- **社群語言包** — 社群分享的語言包列出其他人翻譯的語言包（來自 tigerart.com.au 上的 bitGen 社群，每個都經過管理員檢查）：⤓ 一鍵安裝；⇪ 分享以你的身份將已安裝的語言包傳送到社群，並可附上給管理員的留言；你分享的語言包顯示每個語言包是等待中、已分享還是未被接受（及原因），✕ 可將其撤下。網站的語言包頁面也列出這些語言包，並提供主語言包和上傳表單。 *Where:* 設定 ▸ 語言 ▸ 社群分享的語言包；tigerart.com.au/languages.php。 *Since:* 2.716.0

## 鍵盤快捷鍵

完整的按鍵清單見 PDF 指南（docs/bitGen-Studio-Guide.pdf）以及影像編輯器的 Help > Keyboard Shortcuts。

### 最常用的按鍵

- **P, S, L, 2, 1** — 提示詞面板、Basic Settings、LLM tokens、負面提示詞面板以及 Tools and Properties。 *Where:* 任何地方（輸入文字時除外）
- **Space, J, K, L** — 暫停和播放；向後穿梭、停止和向前穿梭。 *Where:* 時間軸
- **V, B, N, Y, U** — 時間軸的 Select、Ripple、Roll、Slip 和 Slide 工具。 *Where:* 時間軸的圖層上方
- **Ctrl+K, M, I, O** — 分割、標記、In 點和 Out 點。 *Where:* 時間軸
- **F5, F6, F8, F10, F12, Ctrl+Q** — 曲線工具、形狀工具、尺寸、節點 Shape 工具、Outline Pen、Convert to Curves。 *Where:* 影像編輯器
- **N，然後 S, L, R, C, A, P, D, X, T, E, F, M** — 草圖工具及其字母鍵。 *Where:* 影像編輯器
- **Alt+Shift+S, Alt+Shift+R** — 截圖和螢幕錄製。 *Where:* 任何地方
