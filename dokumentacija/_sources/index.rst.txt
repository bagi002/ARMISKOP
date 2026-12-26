ARMISKOP dokumentacija
======================

Zahtjevi, arhitektura i testovi igre na jednom mjestu, povezani u oba smjera. Stranice nastaju iz izvora u
repozitorijumu pri svakom izdanju, pa odgovaraju verziji |version|.

.. list-table::
   :widths: 40 60

   * - High-level zahtjevi
     - :need_count:`type == 'req'`
   * - Softverski zahtjevi
     - :need_count:`type == 'sreq'`
   * - Softverski zahtjevi sa testom
     - :need_count:`type == 'sreq' and provjerava_back`
   * - Cjeline arhitekture
     - :need_count:`type == 'arh'`
   * - Fajlovi sa testovima
     - :need_count:`type == 'test'`

.. toctree::
   :maxdepth: 2
   :hidden:

   _gen/zahtjevi/index
   _gen/arhitektura/index
   _gen/testovi/index
   sljedivost
   Izvorni kod <https://github.com/bagi002/ARMISKOP>
   Tiketi <https://github.com/bagi002/ARMISKOP/issues>
   Izdanja <https://github.com/bagi002/ARMISKOP/releases>
