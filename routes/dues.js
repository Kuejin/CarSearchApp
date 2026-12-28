const express = require("express");
const router = express.Router();
const db = require("../db");
// 1. 회비 내역 조회 (날짜순 -> 입력순 누적 잔액 계산 후 최신순 반환)
router.get("/", (req, res) => {
  const sql = `
    SELECT id, DATE_FORMAT(log_date, '%Y-%m-%d') AS log_date, type, amount, description
    FROM dues_logs
    ORDER BY log_date ASC, id ASC
  `;
  db.query(sql, (err, rows) => {
    if (err) {
      console.error("❌ 회비 조회 오류:", err.message);
      return res.status(500).json({ error: "서버 오류: 회비 내역 조회 실패" });
    }
    let runningBalance = 0;
    const calculatedRows = rows.map((row, index) => {
      const amount = Number(row.amount);
      if (row.type === "INCOME") {
        runningBalance += amount;
      } else {
        runningBalance -= amount;
      }
      return {
        ...row,
        amount,
        no: index + 1,
        balance: runningBalance,
      };
    });
    res.json(calculatedRows.reverse());
  });
});
// 2. 회비 내역 등록
router.post("/", (req, res) => {
  const { log_date, type, amount, description } = req.body;
  const numericAmount = Number(amount);
  if (
    !log_date ||
    !["INCOME", "EXPENSE"].includes(type) ||
    !Number.isFinite(numericAmount) ||
    numericAmount <= 0 ||
    !description ||
    !description.trim()
  ) {
    return res
      .status(400)
      .json({ error: "날짜, 구분, 양수 금액, 내용을 올바르게 입력해주세요." });
  }
  const sql = `
    INSERT INTO dues_logs (log_date, type, amount, description)
    VALUES (?, ?, ?, ?)
  `;
  db.query(
    sql,
    [log_date, type, numericAmount, description.trim()],
    (err, result) => {
      if (err) {
        console.error("❌ 회비 등록 오류:", err.message);
        return res
          .status(500)
          .json({ error: "서버 오류: 회비 내역 등록 실패" });
      }
      res.status(201).json({ message: "등록 완료 :)", id: result.insertId });
    },
  );
});
// 3. 회비 내역 삭제
router.delete("/:id", (req, res) => {
  const sql = `DELETE FROM dues_logs WHERE id = ?`;
  db.query(sql, [req.params.id], (err, result) => {
    if (err) {
      console.error("❌ 회비 삭제 오류:", err.message);
      return res.status(500).json({ error: "서버 오류: 회비 내역 삭제 실패" });
    }
    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ error: "해당 회비 내역을 찾을 수 없습니다." });
    }
    res.json({ message: "삭제 완료 :)" });
  });
});
module.exports = router;
