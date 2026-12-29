# 作業系統互動實驗室

**GitHub Pages**　[作業系統互動實驗室](https://smart0821.github.io/OS-Simulator-Project/)

本專題包含 CPU 排程、程序同步和頁面置換三個互動模擬器。網頁使用 HTML、CSS 與原生 JavaScript，從首頁可進入每個模擬器，各頁上方有返回首頁的連結。

## 功能與操作

| 模擬器 | 已實作功能 | 操作方式 |
| --- | --- | --- |
| CPU 排程 | FCFS、非搶先 SJF、RR；可自訂 Arrival Time、Burst Time 和 Time Quantum；Gantt Chart、每個程序的完成、周轉、等待時間，以及平均值 | 每列輸入「名稱, 到達時間, 執行時間」，選演算法後執行。可選範例 A 或 B，並用步進、播放或滑桿切換時間片。 |
| 程序同步 | 兩個 Thread 共用 counter，含各自的暫存值；支援無鎖與 Mutex；可手動執行 LOAD、ADD、STORE | 選模式後，按 T1 或 T2 的指令按鈕。用「逐步重播交錯案例」重現案例，或用「重設」從初值 0 重來。 |
| 頁面置換 | 自訂 Reference String 和 Frame 數量；支援 FIFO、LRU；逐步顯示各 Frame、Hit、Fault 及淘汰頁 | 用空白、換行或逗號分隔頁碼，設定 Frame 數和演算法後執行。可選範例 A 或 B，並用步進、播放或滑桿回看。 |

## 創意設計

- CPU 排程可重播 Gantt Chart，並顯示每次派送後、執行期間的新到達尚未納入時的 Ready Queue。三種演算法共用輸入與比較表。RR 時間片結束時，恰好抵達的程序會先入列，再將被搶先的程序排到尾端。
- 程序同步把 Mutex 擁有者、等待佇列和逐步指令紀錄放在同一畫面。無鎖和 Mutex 可用相同的交錯嘗試順序比較，觀察 Mutex 如何延後 T2 的 LOAD。
- 頁面置換會高亮本次觸及的 Frame，說明缺頁後是使用空頁框、淘汰最早載入的頁面，或淘汰最久未被使用的頁面。比較表顯示兩種策略的總 Hit 和 Fault。

## 測試紀錄

CPU 的數字依 FCFS／SJF／RR 並列，平均時間取小數點後兩位。CPU 程序資料格式為「名稱、到達、執行」。

| 案例 | 參數或操作 | 預期結果 | 程式實測 |
| --- | --- | --- | --- |
| CPU A | P1(0,7)、P2(2,4)、P3(2,1)，Quantum 2 | 平均等待 4.67／3.67／3.33；SJF 先執行 P1、接著 P3、最後 P2 | 4.67／3.67／3.33；SJF 順序 P1 → P3 → P2 |
| CPU B | A(2,3)、B(5,2)、C(5,1)，Quantum 2 | 0–2 為 Idle；平均等待 0.67／0.33／0.67 | 0–2 為 Idle；0.67／0.33／0.67 |
| 同步 A | 無鎖，T1、T2 交替 LOAD、ADD、STORE | 兩者都從 0 讀起，最後 counter 為 1 | T1、T2 暫存值都為 1，counter 為 1 |
| 同步 B | Mutex，T1 LOAD 後嘗試 T2 LOAD；T1 STORE 後讓 T2 完成 | T2 先等待，之後從 1 讀起，最後 counter 為 2 | T2 等待時暫存值為空；鎖交給 T2 後，counter 最終為 2 |
| 置換 A | 1 2 3 1 4 1 2 3 4，3 Frames | FIFO 為 1 Hit、8 Fault；LRU 為 2 Hit、7 Fault | FIFO 1／8、LRU 2／7；第 5 步 FIFO 淘汰 1，LRU 淘汰 2 |
| 置換 B | 7 7 8 7 8 9，2 Frames | FIFO 和 LRU 都有 3 Hit、3 Fault | 兩者都是 3／3，最後頁框為 [9, 8] |

使用 Node.js 18 或更新版本，在專案根目錄執行 `node --test tests/simulators.test.js` 可重跑上述案例。也可以用各頁的範例按鈕自行操作比對。

## AI 使用與來源

- 使用 OpenAI ChatGPT（Codex）協助規劃畫面、撰寫原始碼及測試，並整理測試紀錄。
- 實作時由 Codex 將模擬演算法與畫面分開，加入同輸入比較、逐步播放及 Mutex 等待流程。Codex 使用預期排程、暫存值、計數與頁框快照撰寫斷言並執行測試。
- 參考課程講義《OS_彈性學習_GitHub創意模擬器》的規格和作業系統觀念。講義列出的 NITK OS Simulator 是設計參考。本專題使用自行撰寫的原始碼，沒有引用外部程式碼或圖片。
