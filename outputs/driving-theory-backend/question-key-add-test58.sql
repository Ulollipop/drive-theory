-- Scoring keys for the authored test 58 (lex.uz Resolution 172).
-- Appends to the existing 2026.10.21 bank version; does not touch the hash-verified
-- 1127-key set. Apply to the Supabase project before deploying a frontend that
-- includes test 58, or cloud accounts cannot save attempts for it.
begin;
insert into drive_private.question_keys(bank_version,question_id,test_id,option_count,correct_option) values
('2026.10.21','58-shablon:0','58-shablon',3,1),
('2026.10.21','58-shablon:1','58-shablon',2,0),
('2026.10.21','58-shablon:2','58-shablon',3,1),
('2026.10.21','58-shablon:3','58-shablon',3,2),
('2026.10.21','58-shablon:4','58-shablon',3,0),
('2026.10.21','58-shablon:5','58-shablon',3,0),
('2026.10.21','58-shablon:6','58-shablon',3,2),
('2026.10.21','58-shablon:7','58-shablon',3,1),
('2026.10.21','58-shablon:8','58-shablon',3,2),
('2026.10.21','58-shablon:9','58-shablon',3,1),
('2026.10.21','58-shablon:10','58-shablon',3,0),
('2026.10.21','58-shablon:11','58-shablon',3,2)
on conflict(bank_version,question_id) do nothing;
do $$ begin
 if (select count(*) from drive_private.question_keys where bank_version='2026.10.21' and test_id='58-shablon') <> 12 then raise exception 'Test 58 key count mismatch'; end if;
end $$;
commit;
