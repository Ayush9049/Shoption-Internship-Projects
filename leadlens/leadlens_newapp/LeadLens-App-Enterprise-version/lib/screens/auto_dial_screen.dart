import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/api_service.dart';

class AutoDialScreen extends StatefulWidget {
  final String? userEmail;

  const AutoDialScreen({super.key, this.userEmail});

  @override
  State<AutoDialScreen> createState() => _AutoDialScreenState();
}

class _AutoDialScreenState extends State<AutoDialScreen> {
  static const _platform = MethodChannel('com.shoption.calltracker/tracking');

  String _email = '';
  bool _isLoading = true;
  String? _errorMessage;
  List<Map<String, dynamic>> _leads = [];
  String _searchQuery = '';
  String _statusFilter = 'all'; // 'all', 'assigned', 'new', 'completed'

  // Auto-Dialer Queue Runner state
  bool _isAutoDialing = false;
  bool _isPaused = false;
  String? _pauseReason;
  int _currentDialIndex = -1;
  int _countdownSeconds = 0;
  Timer? _countdownTimer;
  final int _cooldownDelay = 5; // seconds between calls

  @override
  void initState() {
    super.initState();
    _initUserAndLoadLeads();
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    super.dispose();
  }

  Future<void> _initUserAndLoadLeads() async {
    setState(() => _isLoading = true);
    try {
      final prefs = await SharedPreferences.getInstance();
      if (widget.userEmail != null && widget.userEmail!.isNotEmpty) {
        _email = widget.userEmail!;
      } else {
        _email = prefs.getString('user_email') ?? '';
      }

      await _fetchLeads();
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = e.toString().replaceFirst('Exception: ', '');
          _isLoading = false;
        });
      }
    }
  }

  Future<void> _fetchLeads() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final prefs = await SharedPreferences.getInstance();
      final userId = prefs.getString('user_id') ?? '';
      final sessionEmail = prefs.getString('user_email') ?? '';
      if (_email.isEmpty && sessionEmail.isNotEmpty) {
        _email = sessionEmail;
      }
      final identifier = _email.isNotEmpty
          ? _email
          : (userId.isNotEmpty ? userId : (sessionEmail.isNotEmpty ? sessionEmail : 'me'));

      final items = await ApiService.fetchAssignedLeads(identifier);
      if (mounted) {
        setState(() {
          _leads = items;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _errorMessage = 'Failed to load assigned leads: $e';
          _isLoading = false;
        });
      }
    }
  }

  List<Map<String, dynamic>> get _filteredLeads {
    return _leads.where((lead) {
      final name = '${lead['first_name'] ?? ''} ${lead['last_name'] ?? ''}'.trim().toLowerCase();
      final phone = (lead['phone'] ?? '').toString().toLowerCase();
      final query = _searchQuery.trim().toLowerCase();

      final matchesQuery = query.isEmpty || name.contains(query) || phone.contains(query);

      final status = (lead['status'] ?? '').toString().toLowerCase();
      final matchesStatus = _statusFilter == 'all' || status == _statusFilter;

      return matchesQuery && matchesStatus;
    }).toList();
  }

  Future<void> _callPhoneNumber(String phone) async {
    final cleanPhone = phone.replaceAll(RegExp(r'[^0-9+]'), '');
    try {
      // 1. Try native Intent.ACTION_CALL directly so Android places the call immediately
      final bool? success = await _platform.invokeMethod<bool>('directCall', {'phoneNumber': cleanPhone});
      if (success == true) {
        return;
      }
    } catch (e) {
      debugPrint('[DIRECT CALL] Native directCall failed: $e, falling back to dialer');
    }

    // 2. Fallback to url_launcher if permission was denied or not supported
    final uri = Uri.parse('tel:$cleanPhone');
    try {
      if (await canLaunchUrl(uri)) {
        await launchUrl(uri);
      } else {
        await launchUrl(uri, mode: LaunchMode.externalApplication);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Could not place call: $e'),
            backgroundColor: const Color(0xFFEF4444),
          ),
        );
      }
    }
  }

  Future<String?> _showReasonDialog({
    required String title,
    required String subtitle,
    required List<String> defaultReasons,
  }) async {
    String selectedReason = defaultReasons.first;
    final textController = TextEditingController();
    bool isCustom = false;

    return showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      backgroundColor: const Color(0xFF0F172A),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) => Padding(
          padding: EdgeInsets.only(
            left: 20,
            right: 20,
            top: 20,
            bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
              ),
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: defaultReasons.map((reason) {
                  final isSelected = !isCustom && selectedReason == reason;
                  return ChoiceChip(
                    label: Text(reason),
                    selected: isSelected,
                    selectedColor: const Color(0xFF1F8FFF),
                    backgroundColor: const Color(0xFF1E293B),
                    labelStyle: TextStyle(
                      color: isSelected ? Colors.white : const Color(0xFF94A3B8),
                      fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                      fontSize: 12,
                    ),
                    onSelected: (val) {
                      setModalState(() {
                        isCustom = false;
                        selectedReason = reason;
                      });
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: textController,
                style: const TextStyle(color: Colors.white, fontSize: 14),
                decoration: InputDecoration(
                  hintText: 'Or enter custom reason / remarks...',
                  hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
                  filled: true,
                  fillColor: const Color(0xFF1E293B),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(10),
                    borderSide: BorderSide.none,
                  ),
                ),
                onChanged: (val) {
                  if (val.trim().isNotEmpty) {
                    setModalState(() => isCustom = true);
                  }
                },
              ),
              const SizedBox(height: 20),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => Navigator.pop(ctx, null),
                      style: OutlinedButton.styleFrom(
                        side: const BorderSide(color: Color(0xFF334155)),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      child: const Text('Cancel', style: TextStyle(color: Color(0xFF94A3B8))),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () {
                        final finalReason = (isCustom && textController.text.trim().isNotEmpty)
                            ? textController.text.trim()
                            : selectedReason;
                        Navigator.pop(ctx, finalReason);
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF1F8FFF),
                        padding: const EdgeInsets.symmetric(vertical: 12),
                      ),
                      child: const Text('Confirm', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _startAutoDialSequence() {
    final queue = _filteredLeads;
    if (queue.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No leads in current queue to dial.'),
          backgroundColor: Color(0xFFEAB308),
        ),
      );
      return;
    }

    setState(() {
      _isAutoDialing = true;
      _isPaused = false;
      _pauseReason = null;
      _currentDialIndex = 0;
    });

    ApiService.updateDialerSession(action: 'start').catchError((e) {
      debugPrint('Failed to log dialer start session: $e');
      return <String, dynamic>{};
    });

    _dialCurrentLead();
  }

  Future<void> _pauseAutoDialSequence() async {
    final reason = await _showReasonDialog(
      title: '⏸️ Pause Auto-Dialing',
      subtitle: 'Select the reason for taking a break:',
      defaultReasons: ['🍽️ Lunch Break', '☕ Tea Break', '👥 Team Meeting', '🚻 Washroom Break', '📝 Documentation', 'Other'],
    );
    if (reason == null) return;

    _countdownTimer?.cancel();
    setState(() {
      _isAutoDialing = false;
      _isPaused = true;
      _pauseReason = reason;
      _countdownSeconds = 0;
    });

    try {
      await ApiService.updateDialerSession(action: 'pause', reason: reason);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Dialer paused: $reason'),
            backgroundColor: const Color(0xFFEAB308),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    } catch (e) {
      debugPrint('Failed to log pause session: $e');
    }
  }

  Future<void> _resumeAutoDialSequence() async {
    setState(() {
      _isAutoDialing = true;
      _isPaused = false;
      _pauseReason = null;
    });

    try {
      await ApiService.updateDialerSession(action: 'resume');
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Resuming auto-dialer queue...'),
            backgroundColor: Color(0xFF10B981),
            duration: Duration(seconds: 2),
          ),
        );
      }
    } catch (e) {
      debugPrint('Failed to log resume session: $e');
    }

    _dialCurrentLead();
  }

  Future<void> _stopAutoDialSequenceWithReason() async {
    final reason = await _showReasonDialog(
      title: '⏹️ Stop Auto-Dialing',
      subtitle: 'Why are you stopping the auto-dialing session?',
      defaultReasons: ['🏁 End of Shift', '🎯 Target Completed', '🚨 Technical Issue', '🏃 Leaving for the day', 'Other'],
    );
    if (reason == null) return;

    _countdownTimer?.cancel();
    setState(() {
      _isAutoDialing = false;
      _isPaused = false;
      _pauseReason = null;
      _currentDialIndex = -1;
      _countdownSeconds = 0;
    });

    try {
      await ApiService.updateDialerSession(action: 'end', reason: reason);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Dialer session stopped: $reason'),
            backgroundColor: const Color(0xFFE11D48),
            duration: const Duration(seconds: 3),
          ),
        );
      }
    } catch (e) {
      debugPrint('Failed to log end session: $e');
    }
  }

  void _stopAutoDialSequence([String reason = 'Queue Completed']) {
    _countdownTimer?.cancel();
    setState(() {
      _isAutoDialing = false;
      _isPaused = false;
      _pauseReason = null;
      _currentDialIndex = -1;
      _countdownSeconds = 0;
    });
    ApiService.updateDialerSession(action: 'end', reason: reason).catchError((e) {
      debugPrint('Failed to log queue end: $e');
      return <String, dynamic>{};
    });
  }

  void _dialCurrentLead() {
    final queue = _filteredLeads;
    if (_currentDialIndex < 0 || _currentDialIndex >= queue.length) {
      _stopAutoDialSequence('Queue Completed');
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('🎉 Auto-dial queue completed for all leads!'),
          backgroundColor: Color(0xFF10B981),
        ),
      );
      return;
    }

    final lead = queue[_currentDialIndex];
    final phone = lead['phone'] ?? '';

    // Dial out
    _callPhoneNumber(phone);

    // Schedule next lead cooldown countdown
    _countdownTimer?.cancel();
    setState(() => _countdownSeconds = _cooldownDelay);

    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_countdownSeconds > 1) {
        setState(() => _countdownSeconds--);
      } else {
        timer.cancel();
        if (_isAutoDialing) {
          setState(() {
            _currentDialIndex++;
          });
          _dialCurrentLead();
        }
      }
    });
  }

  void _skipToNextLead() {
    _countdownTimer?.cancel();
    final queue = _filteredLeads;
    if (_currentDialIndex + 1 < queue.length) {
      setState(() => _currentDialIndex++);
      _dialCurrentLead();
    } else {
      _stopAutoDialSequence('Queue Completed');
    }
  }

  Color _getStatusColor(String status) {
    switch (status.toLowerCase()) {
      case 'assigned':
      case 'new':
        return const Color(0xFF1F8FFF);
      case 'dialing':
        return const Color(0xFFEAB308);
      case 'completed':
      case 'contacted':
        return const Color(0xFF10B981);
      case 'lost':
      case 'failed':
        return const Color(0xFFEF4444);
      default:
        return const Color(0xFF94A3B8);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      color: const Color(0xFF050816),
      child: Column(
        children: [
          // ── User Header Pill & Summary ──
          _buildHeaderBar(),

          // ── Auto-Dial Controller Box ──
          _buildAutoDialControlBanner(),

          // ── Search & Filter Chips ──
          _buildFilterSection(),

          // ── Leads List View ──
          Expanded(
            child: _isLoading
                ? const Center(
                    child: CircularProgressIndicator(color: Color(0xFF1F8FFF)),
                  )
                : _errorMessage != null
                    ? _buildErrorView()
                    : _filteredLeads.isEmpty
                        ? _buildEmptyView()
                        : _buildLeadsList(),
          ),
        ],
      ),
    );
  }

  Widget _buildHeaderBar() {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      decoration: const BoxDecoration(
        color: Color(0xFF0E1528),
        border: Border(bottom: BorderSide(color: Color(0xFF1E293B))),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFF1F8FFF).withOpacity(0.15),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.phone_forwarded_rounded, color: Color(0xFF1F8FFF), size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Auto Dial Lead Queue',
                  style: TextStyle(color: Color(0xFFF8FAFC), fontSize: 15, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 2),
                Text(
                  _email.isNotEmpty ? _email : 'No email resolved',
                  style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: const Color(0xFF1E293B),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFF334155)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(Icons.people_alt_outlined, color: Color(0xFF00E6B8), size: 14),
                const SizedBox(width: 4),
                Text(
                  '${_leads.length} Leads',
                  style: const TextStyle(color: Color(0xFF00E6B8), fontWeight: FontWeight.bold, fontSize: 12),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            onPressed: _fetchLeads,
            tooltip: 'Refresh assigned leads',
            icon: const Icon(Icons.refresh_rounded, color: Color(0xFF94A3B8), size: 20),
          ),
        ],
      ),
    );
  }

  Widget _buildAutoDialControlBanner() {
    final queue = _filteredLeads;

    // ── PAUSED STATE BANNER ──
    if (_isPaused) {
      return Container(
        margin: const EdgeInsets.all(12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFF1E293B),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFEAB308), width: 1.5),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFFEAB308).withOpacity(0.15),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEAB308).withOpacity(0.15),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(Icons.pause_circle_rounded, color: Color(0xFFEAB308), size: 22),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Auto-Dialer Paused',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                      ),
                      Text(
                        'Reason: ${_pauseReason ?? 'On Break'}',
                        style: const TextStyle(color: Color(0xFFEAB308), fontSize: 12, fontWeight: FontWeight.w500),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(color: const Color(0xFF334155)),
                  ),
                  child: Text(
                    'Queue: ${_currentDialIndex + 1}/${queue.length}',
                    style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _resumeAutoDialSequence,
                    icon: const Icon(Icons.play_arrow_rounded, size: 18),
                    label: const Text('Resume Queue', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF10B981),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 9),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: ElevatedButton.icon(
                    onPressed: _stopAutoDialSequenceWithReason,
                    icon: const Icon(Icons.stop_circle_outlined, size: 18),
                    label: const Text('Stop Dialer', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFE11D48),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 9),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    }

    // ── ACTIVE DIALING STATE BANNER ──
    if (_isAutoDialing) {
      final currentLead = _currentDialIndex >= 0 && _currentDialIndex < queue.length
          ? queue[_currentDialIndex]
          : null;
      final currentName = currentLead != null
          ? '${currentLead['first_name'] ?? ''} ${currentLead['last_name'] ?? ''}'.trim()
          : 'Lead';
      final currentPhone = currentLead?['phone'] ?? '';

      return Container(
        margin: const EdgeInsets.all(12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFF1E293B),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFF1F8FFF), width: 1.5),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF1F8FFF).withOpacity(0.2),
              blurRadius: 10,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          children: [
            Row(
              children: [
                Container(
                  width: 12,
                  height: 12,
                  decoration: const BoxDecoration(
                    color: Color(0xFF00E6B8),
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Dialing [${_currentDialIndex + 1}/${queue.length}]: $currentName ($currentPhone)',
                    style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: const Color(0xFF050816),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Next: ${_countdownSeconds}s',
                    style: const TextStyle(color: Color(0xFFEAB308), fontWeight: FontWeight.bold, fontSize: 11),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  flex: 3,
                  child: ElevatedButton.icon(
                    onPressed: _skipToNextLead,
                    icon: const Icon(Icons.skip_next_rounded, size: 16),
                    label: const Text('Next Lead', style: TextStyle(fontSize: 11)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF334155),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  flex: 3,
                  child: ElevatedButton.icon(
                    onPressed: _pauseAutoDialSequence,
                    icon: const Icon(Icons.pause_rounded, size: 16),
                    label: const Text('Pause', style: TextStyle(fontSize: 11)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFD97706),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                Expanded(
                  flex: 3,
                  child: ElevatedButton.icon(
                    onPressed: _stopAutoDialSequenceWithReason,
                    icon: const Icon(Icons.stop_rounded, size: 16),
                    label: const Text('Stop', style: TextStyle(fontSize: 11)),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFE11D48),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    }

    return Container(
      margin: const EdgeInsets.fromLTRB(12, 10, 12, 4),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFF0E1528),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFF1E293B)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Row(
            children: [
              const Icon(Icons.bolt_rounded, color: Color(0xFF00E6B8), size: 20),
              const SizedBox(width: 8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Sequential Auto Dial', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13)),
                  Text('${queue.length} ready in current queue', style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11)),
                ],
              ),
            ],
          ),
          ElevatedButton.icon(
            onPressed: queue.isEmpty ? null : _startAutoDialSequence,
            icon: const Icon(Icons.play_arrow_rounded, size: 18),
            label: const Text('Start Auto Dial', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12)),
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF1F8FFF),
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterSection() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      child: Column(
        children: [
          // Search Box
          TextField(
            onChanged: (val) => setState(() => _searchQuery = val),
            style: const TextStyle(color: Colors.white, fontSize: 13),
            decoration: InputDecoration(
              hintText: 'Search leads by name or phone...',
              hintStyle: const TextStyle(color: Color(0xFF64748B), fontSize: 13),
              prefixIcon: const Icon(Icons.search_rounded, color: Color(0xFF64748B), size: 18),
              filled: true,
              fillColor: const Color(0xFF0E1528),
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: const BorderSide(color: Color(0xFF1E293B)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: const BorderSide(color: Color(0xFF1E293B)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: const BorderSide(color: Color(0xFF1F8FFF)),
              ),
            ),
          ),
          const SizedBox(height: 6),
          // Filter Chips Row
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                _buildFilterChip('All', 'all'),
                _buildFilterChip('Assigned', 'assigned'),
                _buildFilterChip('New', 'new'),
                _buildFilterChip('Dialing', 'dialing'),
                _buildFilterChip('Completed', 'completed'),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildFilterChip(String label, String value) {
    final isSelected = _statusFilter == value;
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: ChoiceChip(
        label: Text(label, style: TextStyle(fontSize: 11, color: isSelected ? Colors.white : const Color(0xFF94A3B8))),
        selected: isSelected,
        selectedColor: const Color(0xFF1F8FFF),
        backgroundColor: const Color(0xFF0E1528),
        side: BorderSide(color: isSelected ? const Color(0xFF1F8FFF) : const Color(0xFF1E293B)),
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 0),
        onSelected: (selected) {
          if (selected) setState(() => _statusFilter = value);
        },
      ),
    );
  }

  Widget _buildLeadsList() {
    final list = _filteredLeads;
    return RefreshIndicator(
      color: const Color(0xFF1F8FFF),
      backgroundColor: const Color(0xFF1E293B),
      onRefresh: _fetchLeads,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(12, 4, 12, 20),
        itemCount: list.length,
        separatorBuilder: (context, index) => const SizedBox(height: 8),
        itemBuilder: (context, index) {
          final lead = list[index];
          final isCurrentlyDialing = _isAutoDialing && _currentDialIndex == index;
          return _buildLeadCard(lead, index, isCurrentlyDialing);
        },
      ),
    );
  }

  Widget _buildLeadCard(Map<String, dynamic> lead, int index, bool isCurrent) {
    final firstName = (lead['first_name'] ?? '').toString();
    final lastName = (lead['last_name'] ?? '').toString();
    final fullName = ('$firstName $lastName').trim().isNotEmpty
        ? ('$firstName $lastName').trim()
        : 'Prospect Lead #${lead['id'] ?? index + 1}';
    final phone = (lead['phone'] ?? '').toString();
    final status = (lead['status'] ?? 'assigned').toString().toUpperCase();
    final campaignId = lead['campaign_id'];

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isCurrent ? const Color(0xFF1E293B) : const Color(0xFF0E1528),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isCurrent ? const Color(0xFF1F8FFF) : const Color(0xFF1E293B),
          width: isCurrent ? 1.5 : 1.0,
        ),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: isCurrent ? const Color(0xFF1F8FFF) : const Color(0xFF1E293B),
            child: Text(
              fullName.isNotEmpty ? fullName[0].toUpperCase() : 'L',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                color: isCurrent ? Colors.white : const Color(0xFF1F8FFF),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        fullName,
                        style: const TextStyle(color: Color(0xFFF8FAFC), fontWeight: FontWeight.bold, fontSize: 14),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: _getStatusColor(status).withOpacity(0.15),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: _getStatusColor(status).withOpacity(0.5), width: 0.5),
                      ),
                      child: Text(
                        status,
                        style: TextStyle(color: _getStatusColor(status), fontSize: 10, fontWeight: FontWeight.bold),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    const Icon(Icons.phone_outlined, size: 13, color: Color(0xFF94A3B8)),
                    const SizedBox(width: 4),
                    Text(
                      phone,
                      style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13, letterSpacing: 0.5),
                    ),
                    if (campaignId != null) ...[
                      const SizedBox(width: 8),
                      Text(
                        '• Camp #$campaignId',
                        style: const TextStyle(color: Color(0xFF64748B), fontSize: 11),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          // Direct Call Action Button
          InkWell(
            onTap: () => _callPhoneNumber(phone),
            borderRadius: BorderRadius.circular(20),
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFF10B981).withOpacity(0.2),
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFF10B981).withOpacity(0.5)),
              ),
              child: const Icon(Icons.call, color: Color(0xFF10B981), size: 18),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildEmptyView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.contact_phone_outlined, size: 64, color: Color(0xFF334155)),
            const SizedBox(height: 16),
            const Text(
              'No Assigned Leads Found',
              style: TextStyle(color: Color(0xFFF8FAFC), fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              'No leads are currently assigned to $_email.\nOnce your manager or admin assigns leads to you, they will appear here ready to auto-dial.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
            ),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _fetchLeads,
              icon: const Icon(Icons.refresh_rounded, size: 16),
              label: const Text('Check Again'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF1E293B),
                foregroundColor: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildErrorView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline_rounded, size: 54, color: Color(0xFFEF4444)),
            const SizedBox(height: 12),
            const Text(
              'Failed to Load Leads',
              style: TextStyle(color: Color(0xFFF8FAFC), fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 6),
            Text(
              _errorMessage ?? 'Unknown error occurred.',
              textAlign: TextAlign.center,
              style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
            ),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _fetchLeads,
              icon: const Icon(Icons.refresh),
              label: const Text('Retry'),
              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF1F8FFF), foregroundColor: Colors.white),
            ),
          ],
        ),
      ),
    );
  }
}
