-- Seed complete Kuwait Branch pickup/drop-off timetable routes.
-- Timetable numbers remain strings to preserve leading zeroes.
USE codeta_db;

INSERT IGNORE INTO codeta_route_services
  (id, branch_id, pickup_point, dropoff_point, timetable_number)
SELECT UUID(), branch.id, timetable.pickup_point, timetable.dropoff_point,
       timetable.timetable_number
FROM codeta_branches AS branch
CROSS JOIN (
  SELECT 'SCOTTSDENE' AS pickup_point, 'BELLVILLE' AS dropoff_point, '002402' AS timetable_number
  UNION ALL
  SELECT 'SCOTTSDENE' AS pickup_point, 'BELLVILLE' AS dropoff_point, '002401' AS timetable_number
  UNION ALL
  SELECT 'SCOTTSDENE' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '002402' AS timetable_number
  UNION ALL
  SELECT 'SCOTTSDENE' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '002401' AS timetable_number
  UNION ALL
  SELECT 'SEA FORTH SCHOOLS' AS pickup_point, 'NOORDHOEK' AS dropoff_point, '015502' AS timetable_number
  UNION ALL
  SELECT 'SEA FORTH SCHOOLS' AS pickup_point, 'NOORDHOEK' AS dropoff_point, '015501' AS timetable_number
  UNION ALL
  SELECT 'SEA FORTH SCHOOLS' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '015502' AS timetable_number
  UNION ALL
  SELECT 'SEA FORTH SCHOOLS' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '015501' AS timetable_number
  UNION ALL
  SELECT 'SEA POINT' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000602' AS timetable_number
  UNION ALL
  SELECT 'SEA POINT' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000601' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '012701' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '012702' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'DA GAMA PARK' AS dropoff_point, '019001' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'FISH HOEK' AS dropoff_point, '005301' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'FISH HOEK' AS dropoff_point, '005302' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'FISH HOEK' AS dropoff_point, '005401' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'FISH HOEK' AS dropoff_point, '005402' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'FISH HOEK' AS dropoff_point, '019001' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '001802' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '001801' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'LOTUS RIVER' AS dropoff_point, '015101' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'MUIZENBERG' AS dropoff_point, '008602' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'MUIZENBERG' AS dropoff_point, '008601' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'NOORD HOEK' AS dropoff_point, '005401' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'NOORD HOEK' AS dropoff_point, '005402' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'NYANGA' AS dropoff_point, '001802' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'NYANGA' AS dropoff_point, '001801' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '005301' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '005302' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '005401' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '005402' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'PERDEKLOOF' AS dropoff_point, '019001' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008602' AS timetable_number
  UNION ALL
  SELECT 'SIMONSTOWN' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008601' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '019301' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '019302' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'DELFT' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'DELFT' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'HELDERBERG' AS dropoff_point, '017102' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'HELDERBERG' AS dropoff_point, '017101' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'KARL BREMER HOSP' AS dropoff_point, '005501' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'KARL BREMER HOSP' AS dropoff_point, '005502' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '005801' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '005802' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'LWANDLE' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'LWANDLE' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'MACASSAR' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'MACASSAR' AS dropoff_point, '017102' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'MACASSAR' AS dropoff_point, '017101' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'MACASSAR' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'NYANGA' AS dropoff_point, '005801' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'NYANGA' AS dropoff_point, '005802' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '019301' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '019302' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'STRAND' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '018801' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '018802' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'TYGERBERG' AS dropoff_point, '005501' AS timetable_number
  UNION ALL
  SELECT 'SOMERSET WEST' AS pickup_point, 'TYGERBERG' AS dropoff_point, '005502' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'ATHLONE IND' AS dropoff_point, '019702' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'ATHLONE IND' AS dropoff_point, '019701' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '016401' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000801' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '016402' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000802' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'EPPING IND' AS dropoff_point, '019702' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'EPPING IND' AS dropoff_point, '019701' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'LOTUS RIVER' AS dropoff_point, '016401' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'LOTUS RIVER' AS dropoff_point, '016402' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '000801' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'OCEAN VIEW' AS dropoff_point, '000802' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'RETREAT' AS dropoff_point, '015401' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'RETREAT' AS dropoff_point, '000801' AS timetable_number
  UNION ALL
  SELECT 'STEENBERG' AS pickup_point, 'RETREAT' AS dropoff_point, '000802' AS timetable_number
  UNION ALL
  SELECT 'STELLENBOSCH' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000301' AS timetable_number
  UNION ALL
  SELECT 'STELLENBOSCH' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000302' AS timetable_number
  UNION ALL
  SELECT 'STELLENBOSCH' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '011001' AS timetable_number
  UNION ALL
  SELECT 'STELLENBOSCH' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '011002' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'BELLVILLE' AS dropoff_point, '021301' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'BELLVILLE' AS dropoff_point, '021302' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '019301' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '019302' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'DELFT' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'DELFT' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'LWANDLE' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'LWANDLE' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'MACASSAR' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'MACASSAR' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '005601' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '019301' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '014701' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '019302' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '014702' AS timetable_number
  UNION ALL
  SELECT 'STRAND' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '005602' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'ATLANTIS' AS dropoff_point, '017501' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'ATLANTIS' AS dropoff_point, '017502' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '008001' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '008002' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'CLAREMONT' AS dropoff_point, '012101' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'CLAREMONT' AS dropoff_point, '012102' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'KILLARNEY' AS dropoff_point, '017501' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'KILLARNEY' AS dropoff_point, '017502' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008902' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'WYNBERG' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'STRANDFONTEIN' AS pickup_point, 'WYNBERG' AS dropoff_point, '008902' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000501' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000502' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'EDGEMEAD' AS dropoff_point, '000501' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'EDGEMEAD' AS dropoff_point, '000502' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'RICHWOOD' AS dropoff_point, '000501' AS timetable_number
  UNION ALL
  SELECT 'SUMMER GREENS' AS pickup_point, 'RICHWOOD' AS dropoff_point, '000502' AS timetable_number
  UNION ALL
  SELECT 'TAFELSIG' AS pickup_point, 'BEACON VALLEY' AS dropoff_point, '006401' AS timetable_number
  UNION ALL
  SELECT 'TAFELSIG' AS pickup_point, 'BEACON VALLEY' AS dropoff_point, '006402' AS timetable_number
  UNION ALL
  SELECT 'TAFELSIG' AS pickup_point, 'CLAREMONT' AS dropoff_point, '006401' AS timetable_number
  UNION ALL
  SELECT 'TAFELSIG' AS pickup_point, 'CLAREMONT' AS dropoff_point, '006402' AS timetable_number
  UNION ALL
  SELECT 'TAFELSIG' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '004901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'AIRPORT IND' AS dropoff_point, '009401' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'AIRPORT IND' AS dropoff_point, '009402' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ALEXANDRA HOSP' AS dropoff_point, '004802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ALEXANDRA HOSP' AS dropoff_point, '004801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'AZ BERMAN DR' AS dropoff_point, '014501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'BEACON VALLEY' AS dropoff_point, '018501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'BELLVILLE' AS dropoff_point, '008501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'BELLVILLE' AS dropoff_point, '008502' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '007202' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '007201' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE GATE' AS dropoff_point, '001901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE GATE' AS dropoff_point, '001902' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '007701' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '007702' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '007801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '007802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '014501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CENTURY CITY' AS dropoff_point, '017401' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CENTURY CITY' AS dropoff_point, '017402' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CLAREMONT' AS dropoff_point, '008201' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CLAREMONT' AS dropoff_point, '008101' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CLAREMONT' AS dropoff_point, '008102' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'CLAREMONT' AS dropoff_point, '008202' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DELFT' AS dropoff_point, '009601' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DELFT' AS dropoff_point, '009602' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DIEP RIVER' AS dropoff_point, '008702' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DIEP RIVER' AS dropoff_point, '008701' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '008501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '008502' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'EPPING' AS dropoff_point, '009301' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'EPPING' AS dropoff_point, '009302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'FREEWAY' AS dropoff_point, '014501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'HANOVER PARK' AS dropoff_point, '008302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'KENILWORTH CENTRE' AS dropoff_point, '008302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'KILLARNEY' AS dropoff_point, '009101' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'KILLARNEY' AS dropoff_point, '009102' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'KOEBERG STN' AS dropoff_point, '009201' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'KOEBERG STN' AS dropoff_point, '009202' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'LENTEGEUR HOSP' AS dropoff_point, '009001' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MAITLAND' AS dropoff_point, '009201' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MAITLAND' AS dropoff_point, '009202' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MANDALAY' AS dropoff_point, '004802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MANDALAY' AS dropoff_point, '004801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MANDALAY' AS dropoff_point, '014901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MERRYDALE' AS dropoff_point, '007801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MERRYDALE' AS dropoff_point, '008201' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MERRYDALE' AS dropoff_point, '007802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MERRYDALE' AS dropoff_point, '008202' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'METRO' AS dropoff_point, '018601' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'METRO' AS dropoff_point, '018602' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MOWBRAY' AS dropoff_point, '007701' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MOWBRAY' AS dropoff_point, '007702' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MOWBRAY' AS dropoff_point, '007801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MOWBRAY' AS dropoff_point, '007802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MUIZENBERG' AS dropoff_point, '008602' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MUIZENBERG' AS dropoff_point, '008601' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MUTUAL' AS dropoff_point, '009301' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'MUTUAL' AS dropoff_point, '009302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'N1 CITY' AS dropoff_point, '012802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'N1 CITY' AS dropoff_point, '012801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'NDABENI' AS dropoff_point, '009301' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'NDABENI' AS dropoff_point, '009302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'PHILIPPI' AS dropoff_point, '006101' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'PLUMSTEAD' AS dropoff_point, '008702' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'PLUMSTEAD' AS dropoff_point, '008701' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'RETREAT' AS dropoff_point, '012401' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'RETREAT' AS dropoff_point, '012402' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ROCKLANDS' AS dropoff_point, '012501' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ROCKLANDS' AS dropoff_point, '007701' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ROCKLANDS' AS dropoff_point, '007702' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ROCKLANDS' AS dropoff_point, '008101' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'ROCKLANDS' AS dropoff_point, '008102' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'SIMONSTOWN' AS dropoff_point, '008602' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'SIMONSTOWN' AS dropoff_point, '008601' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '018801' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '018802' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'STELLENBOSCH' AS dropoff_point, '011001' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'STELLENBOSCH' AS dropoff_point, '011002' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'STRANDFONTEIN' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'STRANDFONTEIN' AS dropoff_point, '008902' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'TAFELSIG' AS dropoff_point, '004901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'TYGERBERG' AS dropoff_point, '012302' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'TYGERBERG' AS dropoff_point, '012301' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'WYNBERG' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'TOWN CENTRE' AS pickup_point, 'WYNBERG' AS dropoff_point, '008902' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'BELLVILLE' AS dropoff_point, '002502' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'BELLVILLE' AS dropoff_point, '002501' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '018102' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '002502' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '013901' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '002501' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '013902' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'DURBANVILLE' AS dropoff_point, '018101' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'ESCOM' AS dropoff_point, '013901' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'ESCOM' AS dropoff_point, '013902' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'EVERSDAL' AS dropoff_point, '002502' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'EVERSDAL' AS dropoff_point, '002501' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '018102' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '018101' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'NYANGA' AS dropoff_point, '013901' AS timetable_number
  UNION ALL
  SELECT 'TYGER VALLEY' AS pickup_point, 'NYANGA' AS dropoff_point, '013902' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '007102' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '007101' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'DELFT' AS dropoff_point, '019501' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'HANOVER PARK' AS dropoff_point, '011601' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'HANOVER PARK' AS dropoff_point, '011602' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KARL BREMER HOSP' AS dropoff_point, '005501' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KARL BREMER HOSP' AS dropoff_point, '005502' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '004601' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '004602' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KILLARNEY' AS dropoff_point, '015701' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'KILLARNEY' AS dropoff_point, '015702' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'NYANGA' AS dropoff_point, '018202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'NYANGA' AS dropoff_point, '018201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'PHILIPPI EAST SAP' AS dropoff_point, '018202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'PHILIPPI EAST SAP' AS dropoff_point, '018201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'RAVENSMEAD' AS dropoff_point, '015701' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'RAVENSMEAD' AS dropoff_point, '015702' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '005501' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'SOMERSET WEST' AS dropoff_point, '005502' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '012302' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '012301' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'CHATSWORTH' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'CHATSWORTH' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'ELSIES RIVER' AS dropoff_point, '011402' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'ELSIES RIVER' AS dropoff_point, '011401' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'EPPING IND' AS dropoff_point, '011402' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'EPPING IND' AS dropoff_point, '011401' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'MALMESBURY' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'MALMESBURY' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'UWC' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG HOSP' AS pickup_point, 'UWC' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG STN' AS pickup_point, 'BONTEHEUWEL' AS dropoff_point, '002202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG STN' AS pickup_point, 'BONTEHEUWEL' AS dropoff_point, '002201' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG STN' AS pickup_point, 'ELSIES RIVER' AS dropoff_point, '002202' AS timetable_number
  UNION ALL
  SELECT 'TYGERBERG STN' AS pickup_point, 'ELSIES RIVER' AS dropoff_point, '002201' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'CHATSWORTH' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'CHATSWORTH' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'MALMESBURY' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'MALMESBURY' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'TYGERBERG HOSP' AS dropoff_point, '021201' AS timetable_number
  UNION ALL
  SELECT 'UWC' AS pickup_point, 'TYGERBERG HOSP' AS dropoff_point, '021202' AS timetable_number
  UNION ALL
  SELECT 'VALKENBERG HOSP' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '019202' AS timetable_number
  UNION ALL
  SELECT 'VALKENBERG HOSP' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '019201' AS timetable_number
  UNION ALL
  SELECT 'VALKENBERG HOSP' AS pickup_point, 'DELFT' AS dropoff_point, '019202' AS timetable_number
  UNION ALL
  SELECT 'VALKENBERG HOSP' AS pickup_point, 'DELFT' AS dropoff_point, '019201' AS timetable_number
  UNION ALL
  SELECT 'WELGEMOED' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '018301' AS timetable_number
  UNION ALL
  SELECT 'WELGEMOED' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '018302' AS timetable_number
  UNION ALL
  SELECT 'WELGEMOED' AS pickup_point, 'KENRIDGE' AS dropoff_point, '018301' AS timetable_number
  UNION ALL
  SELECT 'WELGEMOED' AS pickup_point, 'KENRIDGE' AS dropoff_point, '018302' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'BELLVILLE' AS dropoff_point, '000702' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'BELLVILLE' AS dropoff_point, '000701' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000702' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'CAPE TOWN' AS dropoff_point, '000701' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'PAARL' AS dropoff_point, '000702' AS timetable_number
  UNION ALL
  SELECT 'WELLINGTON' AS pickup_point, 'PAARL' AS dropoff_point, '000701' AS timetable_number
  UNION ALL
  SELECT 'WESTGATE MALL' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '005702' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'BISHOPSCOURT' AS dropoff_point, '002802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014801' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'BLUEDOWNS' AS dropoff_point, '014802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'BONTEHEUWEL' AS dropoff_point, '019602' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'BONTEHEUWEL' AS dropoff_point, '019601' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'CLAREMONT' AS dropoff_point, '002802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'CONSTANTIA' AS dropoff_point, '002802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'DELFT' AS dropoff_point, '014801' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'DELFT' AS dropoff_point, '014802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HANOVER PARK' AS dropoff_point, '003802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HANOVER PARK' AS dropoff_point, '003801' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HOUT BAY' AS dropoff_point, '013202' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HOUT BAY' AS dropoff_point, '003202' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HOUT BAY' AS dropoff_point, '003201' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'HOUT BAY' AS dropoff_point, '013201' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '003202' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '003201' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '006801' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'KHAYELITSHA' AS dropoff_point, '006802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'MANENBERG' AS dropoff_point, '003802' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'MANENBERG' AS dropoff_point, '003801' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'NYANGA' AS dropoff_point, '006001' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'NYANGA' AS dropoff_point, '006002' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'PHILIPPI EAST SAP' AS dropoff_point, '013202' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'PHILIPPI EAST SAP' AS dropoff_point, '013201' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'STRANDFONTEIN' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'STRANDFONTEIN' AS dropoff_point, '008902' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008901' AS timetable_number
  UNION ALL
  SELECT 'WYNBERG' AS pickup_point, 'TOWN CENTRE' AS dropoff_point, '008902' AS timetable_number
) AS timetable
WHERE branch.code = 'KWT';
