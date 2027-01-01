import { PROFILE, SOURCES, VIEWS, createObserverState, isNotusRoute, stepState, viewById } from './model.mjs';
import { ELEVATION, parentAt, ringTransmission, scan, sightline } from './eclipse.mjs';
import fragment from './shader.mjs';

// Standalone shell CSS is a data URL, keeping file: offline packaging self-contained.
const sheet = "data:text/css;base64,Cjpob3N0IHsgZGlzcGxheTpibG9jazsgY29sb3I6I2RiZThmMDsgYmFja2dyb3VuZDojMGIxMTFjOyBjb2xvci1zY2hlbWU6ZGFyazsgZm9udC1mYW1pbHk6Ik5vdG8gU2FucyBDSksgU0MiLCJNaWNyb3NvZnQgWWFIZWkiLHN5c3RlbS11aSxzYW5zLXNlcmlmOyB9CiosICo6OmJlZm9yZSwgKjo6YWZ0ZXIgeyBib3gtc2l6aW5nOmJvcmRlci1ib3g7IH0KLnN0YXRpb24geyBtaW4taGVpZ2h0Om1pbig3NTBweCwxMDBkdmgpOyBkaXNwbGF5OmdyaWQ7IGdyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpIG1pbm1heCgyOTJweCwzMiUpOyBncmlkLXRlbXBsYXRlLXJvd3M6YXV0byBtaW5tYXgoNDYwcHgsIDFmcikgYXV0bzsgcGFkZGluZzpjbGFtcCgxMnB4LDIuNHZ3LDM2cHgpOyBnYXA6MTRweDsgYmFja2dyb3VuZDpyYWRpYWwtZ3JhZGllbnQoZWxsaXBzZSBhdCA4JSAwJSwjMTcyNjM4LHRyYW5zcGFyZW50IDUyJSksIzBiMTExYzsgfQpoZWFkZXIgeyBncmlkLWNvbHVtbjoxLy0xOyBkaXNwbGF5OmZsZXg7IGFsaWduLWl0ZW1zOmNlbnRlcjsgZ2FwOjE1cHg7IHBhZGRpbmc6MCAwIDE2cHg7IGJvcmRlci1ib3R0b206MXB4IHNvbGlkICMyNTM4NDU7IH0KLm1hcmsgeyBkaXNwbGF5OmdyaWQ7IHBsYWNlLWl0ZW1zOmNlbnRlcjsgd2lkdGg6NDZweDsgbWluLWhlaWdodDo0NHB4OyBib3JkZXI6MXB4IHNvbGlkICM0MzcxN2Q7IGNvbG9yOiM5YmVkZTI7IGZvbnQtc2l6ZToyM3B4OyBiYWNrZ3JvdW5kOiMxMDIwMjg7IGZsZXg6bm9uZTsgfQouZXllYnJvdywudG9wbGluZSwubW9kZS1sYWJlbCwubWVhc3VyZSwudGFnLC5pZGVudGl0eSB7IGZvbnQtZmFtaWx5OnVpLW1vbm9zcGFjZSxtb25vc3BhY2U7IGxldHRlci1zcGFjaW5nOi4xM2VtOyBmb250LXdlaWdodDo2MDA7IH0KLmV5ZWJyb3cgeyBjb2xvcjojOWFkZGQ4OyBmb250LXNpemU6MTBweDsgfQoubWFzdCB7IG1hcmdpbjo1cHggMCAwOyBjb2xvcjojZDhlNmVmOyBmb250LXNpemU6MTVweDsgZm9udC13ZWlnaHQ6NTAwOyB9Ci50YWcgeyBtYXJnaW4tbGVmdDphdXRvOyBib3JkZXI6MXB4IHNvbGlkICM4YzY4NDI7IGJhY2tncm91bmQ6IzM1MjkxZDsgY29sb3I6I2Y4Y2I4ZTsgZm9udC1zaXplOjEwcHg7IHBhZGRpbmc6OHB4IDExcHg7IHdoaXRlLXNwYWNlOm5vd3JhcDsgfQouc3RhZ2UgeyBtaW4taGVpZ2h0OjQ2MHB4OyBwb3NpdGlvbjpyZWxhdGl2ZTsgb3ZlcmZsb3c6aGlkZGVuOyBib3JkZXI6MXB4IHNvbGlkICMyNzNjNGQ7IGJhY2tncm91bmQ6IzBiMTUyNDsgaXNvbGF0aW9uOmlzb2xhdGU7IH0KLnN0YWdlOjphZnRlciB7IGNvbnRlbnQ6IiI7IHBvc2l0aW9uOmFic29sdXRlOyBpbnNldDoxMXB4OyBib3JkZXI6MXB4IHNvbGlkICM0MjY0NzU3NTsgcG9pbnRlci1ldmVudHM6bm9uZTsgfQpjYW52YXMgeyBkaXNwbGF5OmJsb2NrOyB3aWR0aDoxMDAlOyBoZWlnaHQ6MTAwJTsgbWluLWhlaWdodDo0NjBweDsgcG9zaXRpb246YWJzb2x1dGU7IGluc2V0OjA7IHRvdWNoLWFjdGlvbjpub25lOyBjdXJzb3I6Z3JhYjsgfQpjYW52YXM6YWN0aXZlIHsgY3Vyc29yOmdyYWJiaW5nOyB9CmNhbnZhczpmb2N1cy12aXNpYmxlIHsgb3V0bGluZToycHggc29saWQgI2E1ZWVlMjsgb3V0bGluZS1vZmZzZXQ6LTZweDsgfQoudG9wbGluZSwubW9kZS1sYWJlbCwuZ2VzdHVyZSwubWVhc3VyZSwuYWxlcnQgeyBwb3NpdGlvbjphYnNvbHV0ZTsgcG9pbnRlci1ldmVudHM6bm9uZTsgei1pbmRleDoxOyB9Ci50b3BsaW5lIHsgdG9wOjI1cHg7IGxlZnQ6MjZweDsgcmlnaHQ6MjdweDsgY29sb3I6I2I5ZDRlNTsgZGlzcGxheTpmbGV4OyBnYXA6OHB4OyBhbGlnbi1pdGVtczpjZW50ZXI7IGZvbnQtc2l6ZTo5cHg7IH0KLnRvcGxpbmUgc3BhbjpmaXJzdC1jaGlsZCB7IG1hcmdpbi1yaWdodDphdXRvOyB9Ci5kb3QgeyBjb2xvcjojYjllN2M0OyB9Ci5tb2RlLWxhYmVsIHsgYm90dG9tOjI2cHg7IGxlZnQ6MjdweDsgY29sb3I6I2IyZDBlNTsgZm9udC1zaXplOjEwcHg7IH0KLm1lYXN1cmUgeyBib3R0b206MjRweDsgcmlnaHQ6MjdweDsgY29sb3I6I2ExYjdjNjsgZm9udC1zaXplOjhweDsgbGluZS1oZWlnaHQ6MS41OyB0ZXh0LWFsaWduOnJpZ2h0OyB9Ci5nZXN0dXJlIHsgYm90dG9tOjQ3cHg7IGxlZnQ6MjdweDsgY29sb3I6I2ExYjdjNjsgZm9udC1zaXplOjEwcHg7IH0KLmFsZXJ0IHsgaW5zZXQ6MDsgZGlzcGxheTpncmlkOyBwbGFjZS1jb250ZW50OmNlbnRlcjsgcGFkZGluZzozNXB4OyB0ZXh0LWFsaWduOmNlbnRlcjsgY29sb3I6I2Y4Y2I4ZTsgfQouYWxlcnRbaGlkZGVuXSB7IGRpc3BsYXk6bm9uZTsgfQouZGF0YSB7IGRpc3BsYXk6ZmxleDsgZmxleC1kaXJlY3Rpb246Y29sdW1uOyBwYWRkaW5nOmNsYW1wKDE4cHgsMi41dncsMzVweCk7IGJvcmRlcjoxcHggc29saWQgIzMxNDc1ODsgYmFja2dyb3VuZDpsaW5lYXItZ3JhZGllbnQoMTQ1ZGVnLCMxNDI1MmYgMCUsIzEwMTkyNSA1NiUsIzEwMWEyNSAxMDAlKTsgfQoucmVmIHsgY29sb3I6I2E5YzdkNTsgfQoubmFtZSB7IGRpc3BsYXk6ZmxleDsgYWxpZ24taXRlbXM6YmFzZWxpbmU7IGZsZXgtd3JhcDp3cmFwOyBnYXA6OXB4IDEzcHg7IG1hcmdpbjoxMHB4IDAgN3B4OyB9CmgxIHsgZm9udDo2MDAgY2xhbXAoNTJweCw2LjR2dyw5NHB4KS8uOTQgR2VvcmdpYSwiVGltZXMgTmV3IFJvbWFuIixzZXJpZjsgbGV0dGVyLXNwYWNpbmc6LS4wNjVlbTsgbWFyZ2luOjA7IGNvbG9yOiNmNGYxZTg7IH0KLm5hbWUgc3BhbiB7IGZvbnQ6NjAwIDE4cHgvMS4yNSAiTm90byBTZXJpZiBDSksgU0MiLHNlcmlmOyB3aGl0ZS1zcGFjZTpub3dyYXA7IGNvbG9yOiM5Y2RlY2I7IH0KLmlkZW50aXR5IHsgY29sb3I6I2M3ZDRkYjsgZm9udC1zaXplOjEwcHg7IGxpbmUtaGVpZ2h0OjEuNjU7IHBhZGRpbmctYm90dG9tOjIwcHg7IGJvcmRlci1ib3R0b206MXB4IHNvbGlkICMzNDQ5NTE7IH0KLmlkZW50aXR5IHNwYW4geyBjb2xvcjojZjZiYjgxOyBtYXJnaW46MCAzcHg7IH0KLnJlYWRvdXQgeyBtYXJnaW46MThweCAwOyB9CmgyIHsgbWFyZ2luOjZweCAwOyBjb2xvcjojZWRmNGY2OyBmb250LXNpemU6MTlweDsgZm9udC13ZWlnaHQ6NjUwOyB9Ci5kZXNjcmlwdGlvbiB7IG1hcmdpbjowOyBjb2xvcjojYzJkMGQ2OyBmb250LXNpemU6MTNweDsgbGluZS1oZWlnaHQ6MS43MjsgfQouZ2FpbiB7IG1hcmdpbi10b3A6YXV0bzsgZGlzcGxheTpncmlkOyBncmlkLXRlbXBsYXRlLWNvbHVtbnM6MWZyIGF1dG87IGdhcDo1cHggMTJweDsgZm9udC1zaXplOjEycHg7IGFsaWduLWl0ZW1zOmNlbnRlcjsgY29sb3I6I2NmZGZkZjsgfQouZ2FpbiBvdXRwdXQgeyBmb250LWZhbWlseTp1aS1tb25vc3BhY2UsbW9ub3NwYWNlOyBjb2xvcjojYzBmZmVmOyB9Ci5nYWluIGlucHV0IHsgZ3JpZC1jb2x1bW46MS8tMTsgd2lkdGg6MTAwJTsgbWFyZ2luOjRweCAwIDEwcHg7IGFjY2VudC1jb2xvcjojODhkNWNkOyB9Ci5hdXggeyBkaXNwbGF5OmZsZXg7IGZsZXgtd3JhcDp3cmFwOyBnYXA6N3B4OyB9CmJ1dHRvbiB7IGJvcmRlcjoxcHggc29saWQgIzQwNWQ2ZTsgY29sb3I6I2RiZTllZTsgYmFja2dyb3VuZDojMTQyNjMxOyBmb250OjUwMCAxMnB4LzEuMiAiTm90byBTYW5zIENKSyBTQyIsc3lzdGVtLXVpLHNhbnMtc2VyaWY7IGJvcmRlci1yYWRpdXM6MDsgcGFkZGluZzo4cHggMTFweDsgY3Vyc29yOnBvaW50ZXI7IG1pbi1oZWlnaHQ6MzVweDsgfQpidXR0b246aG92ZXIgeyBiYWNrZ3JvdW5kOiMyMTQ0NTE7IH0KYnV0dG9uOmZvY3VzLXZpc2libGUsaW5wdXQ6Zm9jdXMtdmlzaWJsZSB7IG91dGxpbmU6MnB4IHNvbGlkICNhOGVmZTI7IG91dGxpbmUtb2Zmc2V0OjJweDsgfQpidXR0b25bYXJpYS1wcmVzc2VkPSJ0cnVlIl0geyBib3JkZXItY29sb3I6I2ExZTNkNzsgY29sb3I6I2UzZmJmNDsgYmFja2dyb3VuZDojMjM1MjRmOyB9CmZvb3RlciB7IG1hcmdpbi10b3A6MTdweDsgcGFkZGluZy10b3A6MTBweDsgYm9yZGVyLXRvcDoxcHggc29saWQgIzM0NDk1MTsgY29sb3I6I2E4YmJjNzsgZm9udC1zaXplOjExcHg7IGxpbmUtaGVpZ2h0OjEuNTI7IH0KZm9vdGVyIHAgeyBtYXJnaW46NHB4IDAgMDsgfQpmb290ZXIgLnRydXRoIHsgY29sb3I6I2Y0YzU4ZjsgfQpuYXYgeyBkaXNwbGF5OmdyaWQ7IGdyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoNSxtaW5tYXgoMCwxZnIpKTsgZ2FwOjdweDsgZ3JpZC1jb2x1bW46MS8tMTsgfQpuYXYgYnV0dG9uIHsgbWluLWhlaWdodDo0NnB4OyB0ZXh0LWFsaWduOmxlZnQ7IHBhZGRpbmc6OHB4IDEycHg7IHdoaXRlLXNwYWNlOm5vcm1hbDsgfQpAbWVkaWEobWF4LXdpZHRoOjg4MHB4KSB7CiAgLnN0YXRpb24geyBncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMWZyKSBtaW5tYXgoMjM2cHgsMzUlKTsgZ2FwOjlweDsgfQogIC5kYXRhIHsgcGFkZGluZzoxOHB4OyB9CiAgaDEgeyBmb250LXNpemU6NTdweDsgfQogIC5uYW1lIHNwYW4geyBmb250LXNpemU6MTVweDsgfQp9CkBtZWRpYShtYXgtd2lkdGg6Njc1cHgpIHsKICAuc3RhdGlvbiB7IGdyaWQtdGVtcGxhdGUtY29sdW1uczptaW5tYXgoMCwxZnIpOyBncmlkLXRlbXBsYXRlLXJvd3M6YXV0byBhdXRvIGF1dG8gYXV0bzsgcGFkZGluZzoxMHB4OyB9CiAgaGVhZGVyIHsgZ2FwOjdweDsgcGFkZGluZy1ib3R0b206OXB4OyBmbGV4LXdyYXA6d3JhcDsgfQogIC5tYXJrIHsgbWluLWhlaWdodDozNnB4OyB3aWR0aDozNnB4OyB9CiAgLmV5ZWJyb3cgeyBmb250LXNpemU6OXB4OyB9CiAgLm1hc3QgeyBmb250LXNpemU6MTJweDsgfQogIC50YWcgeyBwYWRkaW5nOjRweCA3cHg7IGZvbnQtc2l6ZTo4cHg7IH0KICAuZXhpdCBidXR0b24geyBmb250LXNpemU6MTBweDsgcGFkZGluZzo1cHg7IG1pbi1oZWlnaHQ6MjhweDsgfQogIC5zdGFnZSwgY2FudmFzIHsgbWluLWhlaWdodDozNDVweDsgfQogIC5kYXRhIHsgZ3JpZC1yb3c6NDsgcGFkZGluZzoxNXB4OyB9CiAgbmF2IHsgZ3JpZC1yb3c6MzsgfQogIG5hdiBidXR0b24geyBwYWRkaW5nOjZweDsgZm9udC1zaXplOjEwcHg7IH0KICAudG9wbGluZSB7IHRvcDoyM3B4OyBsZWZ0OjIxcHg7IHJpZ2h0OjIxcHg7IGZvbnQtc2l6ZTo4cHg7IH0KICAubW9kZS1sYWJlbCwuZ2VzdHVyZSB7IGxlZnQ6MjFweDsgfQogIC5tb2RlLWxhYmVsLC5tZWFzdXJlIHsgYm90dG9tOjIxcHg7IH0KICAubWVhc3VyZSB7IHJpZ2h0OjIxcHg7IH0KICAuZ2VzdHVyZSB7IGJvdHRvbTo0MHB4OyB9CiAgaDEgeyBmb250LXNpemU6NThweDsgfQp9Ci8qIFRoZSBhcnR3b3JrIGlzIHRoZSBwcmltYXJ5IHBhbmVsOyB0ZWxlbWV0cnkga2VlcHMgYSBjb21wYWN0IGxlZnQtdG8tcmlnaHQKICAgcmVhZGluZyBvcmRlciBhbmQgbGVnaWJsZSBkaXNjbG9zdXJlIHdpdGhvdXQgYWRkaW5nIGEgc2Vjb25kIHRpdGxlIGNhcmQuICovCi5zdGF0aW9ue21pbi1oZWlnaHQ6MDtncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMWZyKSBtaW5tYXgoMjMwcHgsMjYlKTtncmlkLXRlbXBsYXRlLXJvd3M6YXV0byBtaW5tYXgoY2xhbXAoMzUwcHgsNTB2aCw0NjdweCksYXV0bykgYXV0bztwYWRkaW5nOmNsYW1wKDdweCwxLjJ2dywxNHB4KTtnYXA6OHB4O2JhY2tncm91bmQ6IzEwMWMyN30KaGVhZGVye3BhZGRpbmc6MCAwIDdweDtnYXA6OHB4fQoubWFya3t3aWR0aDozMnB4O21pbi1oZWlnaHQ6MzJweDtmb250LXNpemU6MTdweH0KLm1hc3R7bWFyZ2luOjFweCAwIDB9Ci5zdGFnZSxjYW52YXN7bWluLWhlaWdodDowfQouc3RhZ2U6OmFmdGVye2luc2V0OjhweDtib3JkZXItY29sb3I6IzdiYjhiNDVlfQoudG9wbGluZXt0b3A6MTRweDtsZWZ0OjE3cHg7cmlnaHQ6MTdweDtmb250LXNpemU6MTFweDtsZXR0ZXItc3BhY2luZzouMTJlbTtjb2xvcjojZGRlOGUzfQoubW9kZS1sYWJlbHtib3R0b206MTZweDtsZWZ0OjE2cHg7Zm9udC1zaXplOjExcHg7Y29sb3I6I2U3ZWZlNDt0ZXh0LXNoYWRvdzowIDFweCA0cHggIzAzMDcwYn0KLmdlc3R1cmV7Ym90dG9tOjM3cHg7bGVmdDoxNnB4O2ZvbnQtc2l6ZToxMHB4O2NvbG9yOiNkMmU5ZWE7dGV4dC1zaGFkb3c6MCAxcHggNHB4ICMwMzA3MGJ9Ci5tZWFzdXJle2JvdHRvbToxNHB4O3JpZ2h0OjE3cHg7Zm9udC1zaXplOjlweDtjb2xvcjojYmZkN2Q4O3RleHQtc2hhZG93OjAgMXB4IDRweCAjMDMwNzBifQouZGF0YXtwYWRkaW5nOjEycHggMTRweDtiYWNrZ3JvdW5kOiMxNzJhMzR9Ci5uYW1le21hcmdpbjo0cHggMCAycHh9Cmgxe2ZvbnQtc2l6ZTpjbGFtcCgzMnB4LDUuNnZ3LDYwcHgpfQouaWRlbnRpdHl7cGFkZGluZy1ib3R0b206N3B4fQoucmVhZG91dHttYXJnaW46N3B4IDB9Cmgye2ZvbnQtc2l6ZToxN3B4O21hcmdpbjozcHggMH0KLmRlc2NyaXB0aW9ue2ZvbnQtc2l6ZToxMnB4O2xpbmUtaGVpZ2h0OjEuNjA7Y29sb3I6I2Q1ZTRlMn0KLmdhaW57bWFyZ2luLXRvcDo0cHh9Ci5nYWluIGlucHV0e21hcmdpbjoxcHggMCA0cHg7bWluLWhlaWdodDoyNXB4fQouc2NpZW5jZS1ub3Rle21hcmdpbjo2cHggMCAycHg7cGFkZGluZzo1cHggNnB4O2JhY2tncm91bmQ6IzEwMWYyNztib3JkZXItaW5saW5lLXN0YXJ0OjJweCBzb2xpZCAjN2JiZGIzO2NvbG9yOiNlOWY0ZTk7Zm9udC1zaXplOjExcHh9Ci5hdXggYnV0dG9uLG5hdiBidXR0b257bWluLWhlaWdodDo0NHB4fQpmb290ZXJ7bWFyZ2luLXRvcDo2cHg7cGFkZGluZy10b3A6NXB4fQpmb290ZXIgYXtjb2xvcjojYTdlOWRifSAuc291cmNlc3tsaW5lLWhlaWdodDoxLjQ1fSAuZGF0YXttaW4td2lkdGg6MH0KZm9vdGVyIHB7bWFyZ2luOjNweCAwIDB9CltoaWRkZW5de2Rpc3BsYXk6bm9uZSFpbXBvcnRhbnR9CkBtZWRpYShtYXgtd2lkdGg6Njc1cHgpewogLnN0YXRpb257Z3JpZC10ZW1wbGF0ZS1jb2x1bW5zOm1pbm1heCgwLDFmcik7Z3JpZC10ZW1wbGF0ZS1yb3dzOmF1dG8gbWlubWF4KDI4NnB4LDQ2ZHZoKSBhdXRvIGF1dG99CiAuZGF0YXtwYWRkaW5nOjlweH0KIC5uYW1le2dhcDo3cHh9CiBoMXtmb250LXNpemU6MzRweH0KIC5zdGFnZSxjYW52YXN7bWluLWhlaWdodDowfQogLnRvcGxpbmV7Zm9udC1zaXplOjlweH0KfQoKLyogVGhlIG9yaWdpbmFsIGdhbWUgc2hlbGwgYWxyZWFkeSBsYWJlbHMgdGhpcyB0YXJnZXQuIEtlZXAgdGhlIHNjaWVuY2UKICAgZGlzY2xvc3VyZSBpbiB0aGUgaW5zdHJ1bWVudCBidXQgZ2l2ZSB0aGUgc2NhbiBlbm91Z2ggdmVydGljYWwgc3BhY2UuICovCi5tZXRlcntwYWRkaW5nOjZweCA5cHg7bWFyZ2luOjFweCAwIDNweDtiYWNrZ3JvdW5kOiMwZDFkMjg7Zm9udC1zaXplOjExcHg7Y29sb3I6I2JmZDZkY30KLm1ldGVyPmRpdntkaXNwbGF5OmZsZXg7anVzdGlmeS1jb250ZW50OnNwYWNlLWJldHdlZW47YWxpZ24taXRlbXM6Y2VudGVyO2dhcDo0cHh9Ci5tZXRlciBvdXRwdXR7Zm9udDo2MDAgMTVweC8xLjI1IHVpLW1vbm9zcGFjZSxtb25vc3BhY2U7Y29sb3I6I2ZmZDU5Y30KLm1ldGVyIHN2Z3tkaXNwbGF5OmJsb2NrO3dpZHRoOjEwMCU7aGVpZ2h0OjM1cHg7bWFyZ2luLXRvcDoycHh9Ci5hdXh7Z2FwOjVweDttYXJnaW4tdG9wOjRweH0KLmF1eCBidXR0b257cGFkZGluZzo2cHg7ZmxleDoxIDAgYXV0b30KLnN0YXRpb25bZGF0YS12aWV3PSJlY2xpcHNlIl0gLnNjaWVuY2Utbm90ZXttaW4taGVpZ2h0OjI4cHh9Ci5zdGF0aW9uW2RhdGEtdmlldz0iZWNsaXBzZSJdIC5nZXN0dXJle2JvdHRvbTozOXB4fQouc3RhdGlvbltkYXRhLXZpZXc9ImVjbGlwc2UiXSAubWVhc3VyZXtjb2xvcjojZmZlMmI3fQouc3RhdGlvbltkYXRhLXZpZXc9ImVjbGlwc2UiXSAuYXV4IGJ1dHRvbntmb250LXNpemU6MTFweH0KQG1lZGlhKG1pbi13aWR0aDo2NzZweCl7CiAuc3RhdGlvbntncmlkLXRlbXBsYXRlLWNvbHVtbnM6bWlubWF4KDAsMWZyKSBtaW5tYXgoMjU1cHgsMjglKX0KIC5zdGF0aW9uOmlzKFtkYXRhLXZpZXc9ImVjbGlwc2UiXSxbZGF0YS12aWV3PSJwbGFuZSJdKSAubmFtZXtkaXNwbGF5Om5vbmV9CiAuc3RhdGlvbjppcyhbZGF0YS12aWV3PSJlY2xpcHNlIl0sW2RhdGEtdmlldz0icGxhbmUiXSkgLmlkZW50aXR5e2ZvbnQtc2l6ZToxMHB4O3BhZGRpbmc6NHB4IDB9CiAuc3RhdGlvbltkYXRhLXZpZXc9ImVjbGlwc2UiXSAuYXV4IGJ1dHRvbnttaW4taGVpZ2h0OjM4cHh9CiAuc3RhdGlvbltkYXRhLXZpZXc9ImVjbGlwc2UiXSAuc2NpZW5jZS1ub3Rle21hcmdpbjoycHggMDtsaW5lLWhlaWdodDoxLjQ1fQp9CkBtZWRpYShtYXgtd2lkdGg6Njc1cHgpewogLmF1eCBidXR0b257bWluLWhlaWdodDo0NHB4fQogLnN0YWdlIC5tb2RlLWxhYmVse2ZvbnQtc2l6ZTo5cHg7bGV0dGVyLXNwYWNpbmc6LjA1ZW19CiAuc3RhZ2UgLm1lYXN1cmV7Zm9udC1zaXplOjhweH0KIC5zdGFnZSAuZ2VzdHVyZXtmb250LXNpemU6OXB4fQp9Cg==";
const vertex = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('shader allocation failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(reason || 'shader compilation failed');
  }
  return shader;
}

function initCanvas(canvas, meter) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL unavailable');
  const vert = compile(gl, gl.VERTEX_SHADER, vertex);
  let frag;
  let program;
  let buffer;
  let texture;
  try {
    frag = compile(gl, gl.FRAGMENT_SHADER, fragment);
    program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const u = Object.fromEntries(['uSize', 'uMoon', 'uView', 'uLight', 'uGain', 'uMode', 'uGuide', 'uRingAngle', 'uTransmission',
      'uAperture', 'uParent', 'uReference']
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    const attribute = gl.getAttribLocation(program, 'a');
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    texture = gl.createTexture();
    if (!texture) throw new Error('ring texture unavailable');
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ringTransmission.length, 1, 0,
      gl.LUMINANCE, gl.UNSIGNED_BYTE, ringTransmission);
    gl.uniform1i(u.uTransmission, 0);
    let lastAspect, geometry, profile;
    return {
      draw(state) {
        const bounds = canvas.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return false;
        const scale = Math.min(1.55, window.devicePixelRatio || 1, 1300 / bounds.width, 850 / bounds.height);
        const w = Math.floor(bounds.width * scale), h = Math.floor(bounds.height * scale);
        if (canvas.width !== w) canvas.width = w;
        if (canvas.height !== h) canvas.height = h;
        gl.viewport(0, 0, w, h);
        const mode = VIEWS.indexOf(viewById(state.id));
        const [x, y, r, yaw, tilt, lx, ly, lz] = VIEWS[mode].parameters;
        const aspect = w / h;
        const narrow = aspect < 0.87;
        gl.uniform2f(u.uSize, w, h);
        const moon = [narrow ? x * .45 : x, narrow ? y * .7 : y,
          narrow && mode !== 2 ? Math.min(r, aspect * .84) : r];
        gl.uniform3fv(u.uMoon, moon);
        gl.uniform3f(u.uView, yaw + state.longitude, tilt + state.latitude, 1);
        gl.uniform3f(u.uLight, lx, ly, lz);
        gl.uniform1f(u.uGain, state.exposure);
        gl.uniform1f(u.uMode, mode);
        gl.uniform1f(u.uGuide, Number(state.guides));
        gl.uniform1f(u.uRingAngle, mode === 4 ? ELEVATION : [18,state.ringDeg,7,11][mode]*Math.PI/180);
        if (mode === 4) {
          if (aspect !== lastAspect) {
            const blend = Math.min(1, Math.max(0, (aspect - .67) / .32));
            geometry = sightline(...moon, 1 - blend*blend*(3 - 2*blend));
            profile = scan(geometry);
            lastAspect = aspect;
          }
          gl.uniform3fv(u.uAperture, geometry.aperture);
          gl.uniform3fv(u.uParent, parentAt(geometry, state.transit));
          gl.uniform1f(u.uReference, Number(state.reference));
          meter(profile, state);
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return !gl.isContextLost();
      },
      dispose() { gl.deleteTexture(texture); gl.deleteBuffer(buffer); gl.deleteProgram(program); },
    };
  } catch (error) {
    if (texture) gl.deleteTexture(texture);
    if (buffer) gl.deleteBuffer(buffer);
    if (program) gl.deleteProgram(program);
    throw error;
  } finally {
    gl.deleteShader(vert);
    if (frag) gl.deleteShader(frag);
  }
}

function button(label, name) {
  const item = document.createElement('button');
  item.type = 'button';
  item.textContent = label;
  item.dataset.action = name;
  return item;
}

export function mountProximaCiiObserver(host, { route = PROFILE.route, onExit = () => {}, initialView = 'approach' } = {}) {
  if (!isNotusRoute(route)) throw new RangeError('wrong Atlas object route');
  if (!host || typeof host.append !== 'function') throw new TypeError('observer host is required');
  const returnFocus = host.ownerDocument.activeElement;
  const initialState = createObserverState(initialView);
  let state;
  let closed = false, frame = 0, frameError = null, renderer = null, drag = null;
  const listeners = new AbortController();
  const owner = document.createElement('div');
  owner.className = 'atlas-notus-observer';
  const root = owner.attachShadow({ mode: 'open' });
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = sheet;
  const overlay = document.createElement('section');
  overlay.className = 'station';
  overlay.setAttribute('aria-label', '诺托斯轨道观测仪');
  overlay.innerHTML =
    '<header><div class="mark" aria-hidden="true">◈</div><div><div class="eyebrow">ATLAS DRIFT / OUTER SURVEY</div><p class="mast">比邻星系 · 外轨勘测</p></div><span class="tag">游戏虚构 / FICTION</span><div class="exit"></div></header>' +
    '<div class="stage" data-render="pending"><canvas aria-label="可通过方向键旋转的虚构卫星彩色轨道模型" tabindex="0"></canvas><div class="topline" aria-hidden="true"><span>OPTICAL ARRAY / 03</span><span class="dot">●</span><span class="signal">合成观测 · 非实测</span></div><div class="mode-label" aria-hidden="true"></div><div class="alert" role="status" hidden></div><div class="measure" aria-hidden="true">非等比例视图</div><div class="gesture">拖动 / 方向键旋转</div></div>' +
    '<aside class="data"><div class="eyebrow ref">ATLAS / PX–C–02</div><div class="name"><h1>Notus</h1><span>诺托斯</span></div><div class="identity">PROXIMA C–II <span>·</span> 外侧卫星（游戏设定）</div><div class="readout" aria-live="polite"><div class="eyebrow mode-index"></div><h2></h2><p class="description"></p></div><div class="gain"><label for="notus-gain">显示增益</label><output id="notus-gain-value" for="notus-gain"></output><input type="range" step=".1" min=".6" max="2.4" id="notus-gain" name="gain"></div><div class="gain geometry" hidden><label for="notus-geometry"></label><span class="geometry-value" aria-live="polite"></span><input type="range" step=".1" min="-18" max="18" id="notus-geometry" name="geometry"></div><p class="science-note"></p><div class="aux"></div><footer><p class="truth"></p><p class="scope"></p><p class="sources"></p></footer></aside>' +
    '<nav aria-label="观测分段"></nav>';
  root.append(css, overlay);
  host.append(owner);

  const get = (selector) => overlay.querySelector(selector);
  const canvas = get('canvas'), stage = get('.stage'), alert = get('.alert'), nav = get('nav');
  const closeButton = button('返回近轨 ↗', 'exit'), reset = button('重置视角', 'reset'), guides = button('轨道标线', 'guides');
  get('.exit').append(closeButton);
  get('.aux').append(guides, reset);
  get('.truth').textContent = PROFILE.truth;
  get('.scope').textContent = PROFILE.approach;
  const viewButtons = VIEWS.map((view) => button(view.label, view.id));
  nav.append(...viewButtons);
  const gain = get('#notus-gain'), output = get('#notus-gain-value');
  const geom=get('#notus-geometry'), geomBox=get('.geometry'), outputGeom=get('.geometry-value');
  const meter = document.createElement('div');
  meter.className = 'meter';
  meter.innerHTML =
    '<div><span>取样区透光率 · 模型值</span><output aria-live="polite"></output></div>' +
    '<svg viewBox="0 0 202 34" aria-hidden="true" preserveAspectRatio="none">' +
    '<path d="M1 3H201 M1 17H201 M1 31H201" stroke="#37505b" fill="none"/>' +
    '<polyline fill="none" stroke="#92dfcb" stroke-width="1.5"/>' +
    '<line y1="1" y2="33" stroke="#f8c89a"/><circle r="2.7" fill="#ffcd88"/></svg>';
  geomBox.after(meter);
  const reference = button('无环对照', 'reference');
  get('.aux').prepend(reference);
  let lastProfile;
  function updateMeter(series, sample) {
    if (series !== lastProfile) {
      meter.querySelector('polyline').setAttribute('points',
        series.map((v,i) => (1+i*2) + ',' + (31 - v*28).toFixed(2)).join(' '));
      lastProfile = series;
    }
    const index = Math.round(100 * sample.transit);
    const v = sample.reference ? 1 : series[index];
    const x = String(1 + index*2);
    meter.querySelector('output').value = (100*v).toFixed(1) + '%';
    const line = meter.querySelector('line'), point = meter.querySelector('circle');
    line.setAttribute('x1',x);
    line.setAttribute('x2',x);
    point.setAttribute('cx',x);
    point.setAttribute('cy',String(31 - 28*v));
  }
  for(const [label,href] of [['Cassini · 土卫四冰崖',SOURCES.cliffs],['Cassini · 环掩土卫四',SOURCES.rings],['Hubble · 穿过环面',SOURCES.crossing]]) {
    const link=document.createElement('a');link.href=href;link.textContent=label;link.target='_blank';link.rel='noopener noreferrer';
    const sources=get('.sources'); if(sources.lastChild)sources.append(' · ');sources.append(link);
  }
  function unavailable(reason) {
    frameError = reason;
    stage.dataset.render = 'unavailable';
    alert.textContent = '三维视图不可用。观测分段及虚构说明仍可阅读。';
    alert.hidden = false;
  }
  function ensureFrame() {
    if (frame || closed || frameError || !renderer) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      try { if (renderer.draw(state)) stage.dataset.render = 'ready'; }
      catch (error) { unavailable(error); }
    });
  }
  function update(next) {
    if (closed || next === state) return;
    state = next;
    const view = viewById(state.id);
    overlay.dataset.view = state.id;
    get('.mode-index').textContent = view.marker;
    get('.mode-label').textContent = view.marker;
    get('h2').textContent = view.heading;
    get('.description').textContent = view.description;
    output.value = state.exposure.toFixed(1) + '×';
    gain.value = String(state.exposure);
    const plane=state.id==='plane', occult=state.id==='eclipse';
    geomBox.hidden=!(plane||occult);
    reference.hidden = meter.hidden = !occult;
    reference.setAttribute('aria-pressed', String(state.reference));
    geomBox.querySelector('label').textContent=plane?'视线与环面的夹角':'沿相对掩星路径';
    geom.setAttribute('aria-label',geomBox.querySelector('label').textContent);
    geom.min=plane?'-18':'0';geom.max=plane?'18':'100';geom.step=plane?'.1':'1';
    geom.value=String(plane?state.ringDeg:Math.round(100*state.transit));
    outputGeom.textContent=plane?(state.ringDeg>0?'+':'')+state.ringDeg.toFixed(1)+'°':Math.round(100*state.transit)+'%';
    get('.science-note').textContent=plane
      ? (Math.abs(state.ringDeg)<.2?'沿环面看：环几乎成一线。':state.ringDeg>0?'从环面上方看。':'从环面下方看，近侧已翻转。')
      : occult ? (state.reference ? '无环对照：月面无遮挡，曲线保留原值。' : '环带遮挡视线，不是月食或实际光度。')
      : state.id==='scarp'?'非发光：亮暗区随地形朝向改变。':'同一冰岩表面，随方向与采样位置改变。';
    guides.setAttribute('aria-pressed', String(state.guides));
    viewButtons.forEach((item) => item.setAttribute('aria-pressed', String(item.dataset.action === state.id)));
    ensureFrame();
  }
  const listen = (item, type, handle) => item.addEventListener(type, handle, { signal: listeners.signal });
  const resize = new ResizeObserver(ensureFrame);
  resize.observe(canvas);
  function dispose() {
    if (closed) return;
    closed = true;
    if (frame) cancelAnimationFrame(frame);
    listeners.abort();
    resize.disconnect();
    renderer?.dispose();
    owner.remove();
    // Do not steal focus after switching to a sibling instrument.
    if (returnFocus instanceof HTMLElement && returnFocus.isConnected &&
        (!document.activeElement || document.activeElement === document.body ||
         document.activeElement === returnFocus)) returnFocus.focus({ preventScroll: true });
  }
  function exit() {
    if (closed) return;
    dispose();
    onExit({ id: PROFILE.id, route });
  }
  listen(closeButton, 'click', exit);
  listen(reference, 'click', () => update(stepState(state, { type: 'reference' })));
  listen(reset, 'click', () => update(stepState(state, { type: 'reset' })));
  listen(guides, 'click', () => update(stepState(state, { type: 'guides' })));
  listen(geom, 'input', () => update(stepState(state,state.id==='plane'?{type:'plane',value:geom.valueAsNumber}:{type:'transit',value:geom.valueAsNumber/100})));
  listen(gain, 'input', () => update(stepState(state, { type: 'gain', value: gain.valueAsNumber })));
  viewButtons.forEach((item) => listen(item, 'click', () => update(stepState(state, { type: 'view', id: item.dataset.action }))));
  listen(canvas, 'webglcontextlost', (event) => { event.preventDefault(); unavailable(new Error('context lost')); });
  listen(canvas, 'webglcontextrestored', () => {
    try {
      renderer?.dispose();
      renderer = initCanvas(canvas, updateMeter);
      frameError = null;
      alert.hidden = true;
      ensureFrame();
    } catch (error) { unavailable(error); }
  });
  listen(canvas, 'pointerdown', (event) => {
    if (drag || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  });
  listen(canvas, 'pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    update(stepState(state, { type: 'pan', x: (event.clientX - drag.x) * .008, y: (event.clientY - drag.y) * .008 }));
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  const endDrag = (event) => { if (drag?.id === event.pointerId) drag = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) => listen(canvas, name, endDrag));
  listen(overlay, 'keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); exit(); return; }
    if (event.target !== canvas) return;
    const directions = { ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, -.09], ArrowDown: [0, .09] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    update(stepState(state, { type: 'pan', x: delta[0], y: delta[1] }));
  });
  try { renderer = initCanvas(canvas, updateMeter); }
  catch (error) { unavailable(error); }
  update(initialState);
  closeButton.focus({ preventScroll: true });
  return Object.freeze({ dispose, exit, getState: () => state, getRenderError: () => frameError });
}
