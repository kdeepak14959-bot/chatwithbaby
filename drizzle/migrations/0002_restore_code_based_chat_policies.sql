DROP POLICY IF EXISTS "Room members can read messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Room members can send messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Members can clear room messages" ON public.chat_messages;
CREATE POLICY "Public can read messages" ON public.chat_messages FOR SELECT TO public USING (true);
CREATE POLICY "Public can send message" ON public.chat_messages FOR INSERT TO public WITH CHECK (char_length(content) >= 1 AND char_length(content) <= 1000);

DROP POLICY IF EXISTS "Members can read rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Visitors can create rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Members can update room activity" ON public.chat_rooms;
CREATE POLICY "Public can read rooms" ON public.chat_rooms FOR SELECT TO public USING (true);
CREATE POLICY "Public can create rooms" ON public.chat_rooms FOR INSERT TO public WITH CHECK (char_length(code) >= 4 AND char_length(code) <= 16);
CREATE POLICY "Public can update room activity" ON public.chat_rooms FOR UPDATE TO public USING (char_length(code) >= 4 AND char_length(code) <= 16) WITH CHECK (char_length(code) >= 4 AND char_length(code) <= 16 AND max_participants BETWEEN 2 AND 5 AND char_length(created_by_name) BETWEEN 1 AND 32);

DROP POLICY IF EXISTS "Members can read room membership" ON public.room_members;
DROP POLICY IF EXISTS "Visitors can join a room" ON public.room_members;
DROP POLICY IF EXISTS "Members can update their presence" ON public.room_members;
CREATE POLICY "Public can read room members" ON public.room_members FOR SELECT TO public USING (true);
CREATE POLICY "Public can join room" ON public.room_members FOR INSERT TO public WITH CHECK (char_length(nickname) >= 1 AND char_length(nickname) <= 32);
CREATE POLICY "Public can update own presence" ON public.room_members FOR UPDATE TO public USING (char_length(nickname) >= 1 AND char_length(nickname) <= 32 AND participant_token IS NOT NULL) WITH CHECK (char_length(nickname) >= 1 AND char_length(nickname) <= 32 AND participant_token IS NOT NULL);

DROP POLICY IF EXISTS "Members can read room receipts" ON public.message_reads;
DROP POLICY IF EXISTS "Members can add their own receipts" ON public.message_reads;
CREATE POLICY "Public can read receipts" ON public.message_reads FOR SELECT TO public USING (true);
CREATE POLICY "Public can add read receipt" ON public.message_reads FOR INSERT TO public WITH CHECK (EXISTS (SELECT 1 FROM public.chat_messages msg WHERE msg.id = message_reads.message_id AND msg.room_id = message_reads.room_id) AND EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.id = message_reads.member_id AND rm.room_id = message_reads.room_id));

DROP POLICY IF EXISTS "Members can read room typing" ON public.typing_states;
DROP POLICY IF EXISTS "Members can add their typing state" ON public.typing_states;
DROP POLICY IF EXISTS "Members can update their typing state" ON public.typing_states;
CREATE POLICY "Public can read typing" ON public.typing_states FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert typing" ON public.typing_states FOR INSERT TO public WITH CHECK (EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.id = typing_states.member_id AND rm.room_id = typing_states.room_id));
CREATE POLICY "Public can update typing" ON public.typing_states FOR UPDATE TO public USING (EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.id = typing_states.member_id AND rm.room_id = typing_states.room_id)) WITH CHECK (EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.id = typing_states.member_id AND rm.room_id = typing_states.room_id));

DROP POLICY IF EXISTS "Members can read room reactions" ON public.message_reactions;
DROP POLICY IF EXISTS "Members can add their reactions" ON public.message_reactions;
DROP POLICY IF EXISTS "Members can remove their reactions" ON public.message_reactions;
CREATE POLICY "Public can read reactions" ON public.message_reactions FOR SELECT TO public USING (true);
CREATE POLICY "Public can react" ON public.message_reactions FOR INSERT TO public WITH CHECK (char_length(emoji) >= 1 AND char_length(emoji) <= 8);
CREATE POLICY "Public can remove reaction" ON public.message_reactions FOR DELETE TO public USING (EXISTS (SELECT 1 FROM public.room_members rm WHERE rm.id = message_reactions.member_id AND rm.room_id = message_reactions.room_id));

DROP POLICY IF EXISTS "Room members can download chat media" ON storage.objects;
DROP POLICY IF EXISTS "Room members can upload chat media" ON storage.objects;
DROP POLICY IF EXISTS "No direct chat media deletion" ON storage.objects;
CREATE POLICY "Public can read chat media" ON storage.objects FOR SELECT TO public USING (bucket_id = 'chat-media');
CREATE POLICY "Public can upload chat media" ON storage.objects FOR INSERT TO public WITH CHECK (bucket_id = 'chat-media');
CREATE POLICY "Public can delete chat media" ON storage.objects FOR DELETE TO public USING (bucket_id = 'chat-media');