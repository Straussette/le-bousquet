-- Storage checks every insert policy of storage.objects, so the receipts rule runs for any upload
-- (photos too). Its path helper was only granted through PUBLIC, which the anon lock-down removed:
-- members got "permission denied for function receipt_expense_id" on every upload.
grant execute on function receipt_expense_id(text) to authenticated;
