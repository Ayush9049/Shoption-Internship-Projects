/// Abstract clock interface to enable pure, deterministic unit testing with fake time.
abstract class DialerClock {
  DateTime now();
}

/// System clock for runtime execution.
class SystemDialerClock implements DialerClock {
  const SystemDialerClock();

  @override
  DateTime now() => DateTime.now();
}

/// Fake clock for unit tests that can be manually advanced.
class FakeDialerClock implements DialerClock {
  DateTime _current;

  FakeDialerClock([DateTime? initial]) : _current = initial ?? DateTime(2026, 10, 14, 10, 0, 0);

  @override
  DateTime now() => _current;

  void advance(Duration duration) {
    _current = _current.add(duration);
  }

  void setTime(DateTime time) {
    _current = time;
  }
}
