-- Equipamentos (câmeras, lentes, etc.) e histórico de retiradas/devoluções.
CREATE TABLE IF NOT EXISTS public.sm_equipment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL,
  brand text,
  model text,
  notes text,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.sm_equipment_loans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  equipment_id uuid NOT NULL REFERENCES public.sm_equipment(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  borrowed_at timestamptz NOT NULL DEFAULT now(),
  returned_at timestamptz,
  note text
);
CREATE UNIQUE INDEX IF NOT EXISTS sm_equipment_loans_one_open ON public.sm_equipment_loans(equipment_id) WHERE returned_at IS NULL;
CREATE INDEX IF NOT EXISTS sm_equipment_loans_equipment_idx ON public.sm_equipment_loans(equipment_id, borrowed_at DESC);

ALTER TABLE public.sm_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sm_equipment_loans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Social staff read equipment" ON public.sm_equipment FOR SELECT TO authenticated
  USING (public.has_social_access(auth.uid()) AND NOT public.has_social_role(auth.uid(), 'cliente'));
CREATE POLICY "Social staff update equipment" ON public.sm_equipment FOR UPDATE TO authenticated
  USING (public.has_social_access(auth.uid()) AND NOT public.has_social_role(auth.uid(), 'cliente'));
CREATE POLICY "Social staff read loans" ON public.sm_equipment_loans FOR SELECT TO authenticated
  USING (public.has_social_access(auth.uid()) AND NOT public.has_social_role(auth.uid(), 'cliente'));
CREATE POLICY "Social staff insert loans" ON public.sm_equipment_loans FOR INSERT TO authenticated
  WITH CHECK (public.has_social_access(auth.uid()) AND NOT public.has_social_role(auth.uid(), 'cliente'));
CREATE POLICY "Social staff update loans" ON public.sm_equipment_loans FOR UPDATE TO authenticated
  USING (public.has_social_access(auth.uid()) AND NOT public.has_social_role(auth.uid(), 'cliente'));

INSERT INTO storage.buckets (id, name, public) VALUES ('equipment-images', 'equipment-images', true) ON CONFLICT (id) DO NOTHING;
CREATE POLICY "Equipment images public read" ON storage.objects FOR SELECT USING (bucket_id = 'equipment-images');
CREATE POLICY "Equipment images staff write" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'equipment-images' AND public.has_social_access(auth.uid()));
CREATE POLICY "Equipment images staff update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'equipment-images' AND public.has_social_access(auth.uid()));

INSERT INTO public.sm_equipment (code, name, category, brand, model, notes) VALUES
  ('CEL-001', 'Celular iPhone 14', 'Celular', 'Apple', 'iPhone 14', NULL),
  ('CEL-002', 'Celular iPhone 14 Pro Max', 'Celular', 'Apple', 'iPhone 14 Pro Max', NULL),
  ('CAM-001', 'Câmera Fujifilm', 'Câmera', 'Fujifilm', NULL, 'Confirmar modelo'),
  ('CAM-002', 'Câmera Sony ZV-E10 (1)', 'Câmera', 'Sony', 'ZV-E10', NULL),
  ('CAM-003', 'Câmera Sony ZV-E10 (2)', 'Câmera', 'Sony', 'ZV-E10', NULL),
  ('CAM-004', 'Câmera Sony ZV-E10 (3)', 'Câmera', 'Sony', 'ZV-E10', NULL),
  ('CAM-005', 'Câmera Sony Alpha a6000', 'Câmera', 'Sony', 'Alpha a6000 (ILCE-6000)', 'Grava vídeo em AVCHD'),
  ('LEN-001', 'Lente Sigma 16mm f/1.4', 'Lente', 'Sigma', '16mm f/1.4 DC DN Contemporary', NULL),
  ('LEN-002', 'Lente Tamron 17-70mm f/2.8', 'Lente', 'Tamron', '17-70mm f/2.8 Di III-A VC RXD', NULL),
  ('AUD-001', 'Microfone de lapela Hollyland Mark 2', 'Áudio', 'Hollyland', 'Lark M2', 'Confirmar se o modelo é Lark M2'),
  ('AUD-002', 'Microfone de lapela Hollyland Mark 1', 'Áudio', 'Hollyland', 'Lark M1', 'Confirmar se o modelo é Lark M1'),
  ('ILU-001', 'Ring light', 'Iluminação', NULL, NULL, NULL),
  ('ILU-002', 'Softbox', 'Iluminação', NULL, NULL, NULL),
  ('ILU-003', 'Bastão de LED Luxceo com tripé', 'Iluminação', 'Luxceo', NULL, 'Acompanha tripé'),
  ('ILU-004', 'Mini bastão de LED Luxceo', 'Iluminação', 'Luxceo', NULL, NULL),
  ('ILU-005', 'Flash Godox TT350', 'Iluminação', 'Godox', 'TT350', NULL),
  ('TRP-001', 'Tripé Digipod com encaixe para gravação (1)', 'Tripé / Suporte', 'Digipod', NULL, NULL),
  ('TRP-002', 'Tripé Digipod com encaixe para gravação (2)', 'Tripé / Suporte', 'Digipod', NULL, NULL),
  ('TRP-003', 'Tripé Exbom Tripo X600 (1)', 'Tripé / Suporte', 'Exbom', 'Tripo X600', NULL),
  ('TRP-004', 'Tripé Exbom Tripo X600 (2)', 'Tripé / Suporte', 'Exbom', 'Tripo X600', NULL),
  ('TRP-005', 'Tripé Exbom Tripo X600 (3)', 'Tripé / Suporte', 'Exbom', 'Tripo X600', NULL),
  ('GIM-001', 'Gimbal DJI Osmo Mobile 6', 'Estabilizador / Gimbal', 'DJI', 'Osmo Mobile 6', NULL),
  ('GIM-002', 'Gimbal Scorp-C', 'Estabilizador / Gimbal', 'FeiyuTech', 'Scorp-C', NULL),
  ('GIM-003', 'Gimbal básico Coibeu', 'Estabilizador / Gimbal', 'Coibeu', NULL, NULL),
  ('DRN-001', 'Drone DJI Mini 3 Pro', 'Drone', 'DJI', 'Mini 3 Pro', NULL),
  ('COM-001', 'Rádio comunicador / walkie-talkie (1)', 'Comunicação', NULL, NULL, NULL),
  ('COM-002', 'Rádio comunicador / walkie-talkie (2)', 'Comunicação', NULL, NULL, NULL),
  ('COM-003', 'Fone para rádio comunicador (1)', 'Comunicação', NULL, NULL, NULL),
  ('COM-004', 'Fone para rádio comunicador (2)', 'Comunicação', NULL, NULL, NULL),
  ('COM-005', 'Fone para rádio comunicador (3)', 'Comunicação', NULL, NULL, NULL),
  ('COM-006', 'Fone para rádio comunicador (4)', 'Comunicação', NULL, NULL, NULL),
  ('POD-001', 'Mesa de som (podcast)', 'Podcast / Transmissão', NULL, NULL, NULL),
  ('POD-002', 'Mesa de corte Blackmagic (podcast)', 'Podcast / Transmissão', 'Blackmagic Design', NULL, 'Confirmar modelo (linha ATEM)'),
  ('CAB-001', 'Cabo HDMI – podcast (1)', 'Cabos', NULL, NULL, NULL),
  ('CAB-002', 'Cabo HDMI – podcast (2)', 'Cabos', NULL, NULL, NULL),
  ('CAB-003', 'Cabo HDMI – podcast (3)', 'Cabos', NULL, NULL, NULL),
  ('ACS-001', 'Colete de gravação em primeira pessoa (POV)', 'Acessórios', NULL, NULL, NULL),
  ('ACS-002', 'Teleprompter Ulanzi', 'Acessórios', 'Ulanzi', NULL, NULL),
  ('ACS-003', 'Grip (1)', 'Acessórios', NULL, NULL, 'Confirmar tipo (grip de câmera, de celular ou de tripé)'),
  ('ACS-004', 'Grip (2)', 'Acessórios', NULL, NULL, 'Confirmar tipo (grip de câmera, de celular ou de tripé)'),
  ('ACS-005', 'Porta-cartões de memória', 'Acessórios', NULL, NULL, NULL),
  ('ACS-006', 'Kit de limpeza', 'Acessórios', NULL, NULL, 'Lenços e mini aspirador'),
  ('MEM-001', 'Cartão de memória (1)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-002', 'Cartão de memória (2)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-003', 'Cartão de memória (3)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-004', 'Cartão de memória (4)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-005', 'Cartão de memória (5)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-006', 'Cartão de memória (6)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)'),
  ('MEM-007', 'Cartão de memória (7)', 'Armazenamento', NULL, NULL, 'Anotar marca e capacidade (GB)')
ON CONFLICT (code) DO NOTHING;
