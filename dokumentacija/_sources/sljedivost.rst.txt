Sljedivost
==========

Veza testa i zahtjeva postoji kada test u tekstu navede njegovu oznaku, na primjer ``REQ-SW-1465``.

Od high-level zahtjeva do testova
---------------------------------

.. include:: _gen/pregled.txt

Softverski zahtjevi bez testa
-----------------------------

Nijedan test ne navodi ove oznake. To ne znači uvijek da ponašanje nije pokriveno.

.. needtable::
   :filter: type == 'sreq' and not provjerava_back
   :columns: id, title, status, refines
   :style: datatables

Softverski zahtjevi bez dijagrama
---------------------------------

.. needtable::
   :filter: type == 'sreq' and not prikazuje_back
   :columns: id, title, status, refines
   :style: datatables
