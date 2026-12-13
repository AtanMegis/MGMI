INSERT INTO locations VALUES
  ('warehouse-jkt','Gudang Jakarta','warehouse','DKI Jakarta',-6.2088,106.8456),
  ('hub-bandung','Hub Bandung','hub','Jawa Barat',-6.9175,107.6191),
  ('store-jkt','MGMI Sehat — Kemang','store','DKI Jakarta',-6.2608,106.8106),
  ('store-medan','MGMI Sehat — Medan','store','Sumatera Utara',3.5952,98.6722),
  ('partner-jkt','Distributor Nusantara','distributor','DKI Jakarta',-6.1751,106.8650);
INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance 30 kapsul',8),('mgmi-daily','MGMI Daily 30 kapsul',5);
INSERT INTO stock VALUES
  ('mgmi-balance','store-jkt',10,0,0),('mgmi-balance','warehouse-jkt',120,0,2),('mgmi-balance','store-medan',6,0,0),
  ('mgmi-daily','store-jkt',24,0,0),('mgmi-daily','warehouse-jkt',80,0,0),('mgmi-daily','store-medan',12,0,0);
INSERT INTO serials (code,level,sku_id,status,location_id,allocated_partner_id,allocated_region) VALUES ('PLT-MGMI-001','pallet','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta');
INSERT INTO serials (code,level,parent_code,sku_id,status,location_id,allocated_partner_id,allocated_region) VALUES
  ('CTN-MGMI-001','carton','PLT-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta'),
  ('CTN-MGMI-002','carton','PLT-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta');
INSERT INTO serials (code,level,parent_code,sku_id,status,location_id,allocated_partner_id,allocated_region,claim_code_hash) VALUES
  ('MGMI-BAL-0001','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta','f99dc1240557eca96248e633c018950c5075cefffcd40d7f0111e963d834b3bf'),
  ('MGMI-BAL-0002','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0003','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0004','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0005','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0006','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0007','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0008','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0009','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0010','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL);
INSERT INTO serial_events (code,from_status,to_status,actor) VALUES
  ('PLT-MGMI-001','produced','in_warehouse','seed'),
  ('CTN-MGMI-001','produced','in_warehouse','seed'),
  ('CTN-MGMI-002','produced','in_warehouse','seed');
INSERT INTO serial_events (code,from_status,to_status,actor) VALUES
  ('PLT-MGMI-001','in_warehouse','in_transit','seed'),
  ('CTN-MGMI-001','in_warehouse','in_transit','seed'),
  ('CTN-MGMI-002','in_warehouse','in_transit','seed'),
  ('PLT-MGMI-001','in_transit','at_store','seed'),
  ('CTN-MGMI-001','in_transit','at_store','seed'),
  ('CTN-MGMI-002','in_transit','at_store','seed');
INSERT INTO serial_events (code,from_status,to_status,actor)
SELECT s.code, step.from_status, step.to_status, 'seed'
FROM serials s
CROSS JOIN (VALUES ('produced','in_warehouse'),('in_warehouse','in_transit'),('in_transit','at_store')) AS step(from_status,to_status)
WHERE s.level = 'unit';
INSERT INTO scan_events (code,kind,lat,lng,region,at,flagged,reason) VALUES
  ('MGMI-BAL-0002','verify',-6.2088,106.8456,'DKI Jakarta',now()-interval '1 day',false,NULL),
  ('MGMI-BAL-0002','verify',3.5952,98.6722,'Sumatera Utara',now()-interval '23 hours 50 minutes',true,'impossible_travel');

\connect mgmi_test
INSERT INTO locations VALUES
  ('warehouse-jkt','Gudang Jakarta','warehouse','DKI Jakarta',-6.2088,106.8456),
  ('hub-bandung','Hub Bandung','hub','Jawa Barat',-6.9175,107.6191),
  ('store-jkt','MGMI Sehat — Kemang','store','DKI Jakarta',-6.2608,106.8106),
  ('store-medan','MGMI Sehat — Medan','store','Sumatera Utara',3.5952,98.6722),
  ('partner-jkt','Distributor Nusantara','distributor','DKI Jakarta',-6.1751,106.8650);
INSERT INTO skus VALUES ('mgmi-balance','MGMI Balance 30 kapsul',8),('mgmi-daily','MGMI Daily 30 kapsul',5);
INSERT INTO stock VALUES
  ('mgmi-balance','store-jkt',10,0,0),('mgmi-balance','warehouse-jkt',120,0,2),('mgmi-balance','store-medan',6,0,0),
  ('mgmi-daily','store-jkt',24,0,0),('mgmi-daily','warehouse-jkt',80,0,0),('mgmi-daily','store-medan',12,0,0);
INSERT INTO serials (code,level,sku_id,status,location_id,allocated_partner_id,allocated_region) VALUES ('PLT-MGMI-001','pallet','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta');
INSERT INTO serials (code,level,parent_code,sku_id,status,location_id,allocated_partner_id,allocated_region) VALUES
  ('CTN-MGMI-001','carton','PLT-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta'),
  ('CTN-MGMI-002','carton','PLT-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta');
INSERT INTO serials (code,level,parent_code,sku_id,status,location_id,allocated_partner_id,allocated_region,claim_code_hash) VALUES
  ('MGMI-BAL-0001','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta','f99dc1240557eca96248e633c018950c5075cefffcd40d7f0111e963d834b3bf'),
  ('MGMI-BAL-0002','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0003','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0004','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0005','unit','CTN-MGMI-001','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0006','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0007','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0008','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0009','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL),
  ('MGMI-BAL-0010','unit','CTN-MGMI-002','mgmi-balance','at_store','store-jkt','partner-jkt','DKI Jakarta',NULL);
INSERT INTO serial_events (code,from_status,to_status,actor) VALUES
  ('PLT-MGMI-001','produced','in_warehouse','seed'),
  ('CTN-MGMI-001','produced','in_warehouse','seed'),
  ('CTN-MGMI-002','produced','in_warehouse','seed');
INSERT INTO serial_events (code,from_status,to_status,actor) VALUES
  ('PLT-MGMI-001','in_warehouse','in_transit','seed'),
  ('CTN-MGMI-001','in_warehouse','in_transit','seed'),
  ('CTN-MGMI-002','in_warehouse','in_transit','seed'),
  ('PLT-MGMI-001','in_transit','at_store','seed'),
  ('CTN-MGMI-001','in_transit','at_store','seed'),
  ('CTN-MGMI-002','in_transit','at_store','seed');
INSERT INTO serial_events (code,from_status,to_status,actor)
SELECT s.code, step.from_status, step.to_status, 'seed'
FROM serials s
CROSS JOIN (VALUES ('produced','in_warehouse'),('in_warehouse','in_transit'),('in_transit','at_store')) AS step(from_status,to_status)
WHERE s.level = 'unit';
INSERT INTO scan_events (code,kind,lat,lng,region,at,flagged,reason) VALUES
  ('MGMI-BAL-0002','verify',-6.2088,106.8456,'DKI Jakarta',now()-interval '1 day',false,NULL),
  ('MGMI-BAL-0002','verify',3.5952,98.6722,'Sumatera Utara',now()-interval '23 hours 50 minutes',true,'impossible_travel');
