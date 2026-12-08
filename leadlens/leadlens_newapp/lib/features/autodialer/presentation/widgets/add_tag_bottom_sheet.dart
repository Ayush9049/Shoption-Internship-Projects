import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/app_error.dart';
import '../../../../core/network/network_info.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../../domain/models/crm_stage_models.dart';
import '../../domain/models/lead_item.dart';
import '../providers/lead_providers.dart';

/// Bottom sheet to browse and assign existing tags to a lead.
/// Employees can only view and assign tags configured by admins, not create new ones.
class AddTagBottomSheet extends ConsumerStatefulWidget {
  final LeadItem lead;
  final bool allowUserCreatedTags;
  final ValueChanged<List<LeadTag>> onTagsUpdated;

  const AddTagBottomSheet({
    super.key,
    required this.lead,
    this.allowUserCreatedTags = false,
    required this.onTagsUpdated,
  });

  static Future<void> show(
    BuildContext context, {
    required LeadItem lead,
    bool allowUserCreatedTags = false,
    required ValueChanged<List<LeadTag>> onTagsUpdated,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => AddTagBottomSheet(
        lead: lead,
        allowUserCreatedTags: allowUserCreatedTags,
        onTagsUpdated: onTagsUpdated,
      ),
    );
  }

  @override
  ConsumerState<AddTagBottomSheet> createState() => _AddTagBottomSheetState();
}

class _AddTagBottomSheetState extends ConsumerState<AddTagBottomSheet> {
  final TextEditingController _inputController = TextEditingController();
  Timer? _debounce;
  List<LeadTag> _suggestions = [];
  bool _isLoading = false;
  bool _isAttaching = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _fetchSuggestions('');
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _inputController.dispose();
    super.dispose();
  }

  void _onSearchChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 250), () {
      _fetchSuggestions(text.trim());
    });
  }

  Future<void> _fetchSuggestions(String search) async {
    setState(() {
      _isLoading = true;
      _error = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final results = await repo.getTags(search: search.isNotEmpty ? search : null);
      if (mounted) {
        setState(() {
          _suggestions = results;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _error = e is AppError ? e.message : 'Unable to load tags: $e';
        });
      }
    }
  }

  Future<void> _attachTag({String? name, int? tagId}) async {
    if (widget.lead.tags.length >= 10) {
      setState(() {
        _error = 'Limit reached: Maximum 10 tags allowed per lead.';
      });
      return;
    }

    setState(() {
      _isAttaching = true;
      _error = null;
    });

    try {
      final repo = ref.read(leadRepositoryProvider);
      final updatedTags = await repo.attachTag(
        leadId: widget.lead.id,
        name: name,
        tagId: tagId,
      );

      if (mounted) {
        widget.onTagsUpdated(updatedTags);
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) {
        String msg = 'Failed to attach tag.';
        if (e is BackendApiError) {
          switch (e.code) {
            case 'TAG_LIMIT_PER_LEAD':
              msg = 'Limit reached: Maximum 10 tags allowed per lead.';
              break;
            case 'TAG_CREATION_DISABLED':
              msg = 'Tag creation is disabled by organization admin.';
              break;
            case 'TAG_INVALID':
              msg = 'Invalid tag name provided.';
              break;
            case 'TAG_ARCHIVED':
              msg = 'This tag is archived and cannot be attached.';
              break;
            default:
              msg = e.message;
          }
        } else if (e is AppError) {
          msg = e.message;
        }

        setState(() {
          _isAttaching = false;
          _error = msg;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final isOnline = ref.watch(isOnlineProvider).valueOrNull ?? true;
    final queryText = _inputController.text.trim();
    final hasExactMatch = _suggestions.any((t) => t.name.toLowerCase() == queryText.toLowerCase());
    final canCreateNew = queryText.isNotEmpty &&
        !hasExactMatch &&
        widget.allowUserCreatedTags &&
        widget.lead.tags.length < 10 &&
        isOnline;

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.80,
        ),
        decoration: BoxDecoration(
          color: surfaceColor,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
          border: Border.all(color: borderColor),
        ),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Drag handle
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: textSecondary.withValues(alpha: 0.3),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 14),

            // Header Row
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Assign Tag (${widget.lead.tags.length}/10)',
                      style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
                    ),
                    Text(
                      widget.lead.fullName,
                      style: AppTypography.caption(color: textSecondary),
                    ),
                  ],
                ),
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 20),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
            const SizedBox(height: 10),

            // Offline banner
            if (!isOnline) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: AppColors.warning.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.warning.withValues(alpha: 0.3)),
                ),
                child: const Text(
                  'Offline — Tag modifications are disabled.',
                  style: TextStyle(fontSize: 12, color: AppColors.warning, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 10),
            ],

            // Error banner
            if (_error != null) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: AppColors.error.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Text(
                  _error!,
                  style: const TextStyle(fontSize: 12, color: AppColors.error, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 10),
            ],

            // Input field with 250ms debounce
            TextField(
              controller: _inputController,
              enabled: isOnline && !_isAttaching,
              onChanged: _onSearchChanged,
              style: TextStyle(color: textPrimary, fontSize: 14),
              decoration: InputDecoration(
                hintText: 'Search tags...',
                hintStyle: TextStyle(color: textSecondary, fontSize: 14),
                prefixIcon: Icon(Icons.search, size: 20, color: textSecondary),
                suffixIcon: queryText.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close, size: 16),
                        onPressed: () {
                          _inputController.clear();
                          _fetchSuggestions('');
                        },
                      )
                    : null,
                filled: true,
                fillColor: isDark ? const Color(0xFF141C2E) : const Color(0xFFF1F5F9),
                contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(10), borderSide: BorderSide(color: borderColor)),
                focusedBorder: const OutlineInputBorder(borderRadius: BorderRadius.all(Radius.circular(10)), borderSide: BorderSide(color: AppColors.brandPrimary)),
              ),
            ),
            const SizedBox(height: 12),

            // Option to create new tag if allowed
            if (canCreateNew) ...[
              InkWell(
                onTap: () => _attachTag(name: queryText),
                borderRadius: BorderRadius.circular(10),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: AppColors.brandPrimary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppColors.brandPrimary.withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.add_circle_outline_rounded, color: AppColors.brandPrimary, size: 18),
                      const SizedBox(width: 8),
                      Text(
                        'Create "$queryText"',
                        style: const TextStyle(
                          color: AppColors.brandPrimary,
                          fontWeight: FontWeight.w700,
                          fontSize: 14,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
            ],

            // Suggestions List
            Flexible(
              child: _isLoading
                  ? const Center(child: Padding(padding: EdgeInsets.all(20), child: CircularProgressIndicator(strokeWidth: 2)))
                  : _suggestions.isEmpty
                      ? Center(
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: 20),
                            child: Text(
                              queryText.isEmpty
                                  ? 'No tags available. Contact your admin to configure tags.'
                                  : 'No matching tags found.',
                              style: TextStyle(color: textSecondary, fontSize: 13),
                            ),
                          ),
                        )
                      : ListView.separated(
                          shrinkWrap: true,
                          itemCount: _suggestions.length,
                          separatorBuilder: (context, index) => Divider(height: 1, color: borderColor),
                          itemBuilder: (context, index) {
                            final tag = _suggestions[index];
                            final alreadyAttached = widget.lead.tags.any((t) => t.id == tag.id);

                            return Material(
                              color: Colors.transparent,
                              child: ListTile(
                                dense: true,
                                contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                leading: Container(
                                  width: 12,
                                  height: 12,
                                  decoration: BoxDecoration(color: tag.color, shape: BoxShape.circle),
                                ),
                                title: Text(
                                  tag.name,
                                  style: TextStyle(
                                    color: textPrimary,
                                    fontWeight: alreadyAttached ? FontWeight.w700 : FontWeight.w500,
                                  ),
                                ),
                                trailing: alreadyAttached
                                    ? const Text('Added', style: TextStyle(color: AppColors.success, fontSize: 12, fontWeight: FontWeight.w600))
                                    : const Icon(Icons.add_rounded, size: 20, color: AppColors.brandPrimary),
                                onTap: alreadyAttached || !isOnline
                                    ? null
                                    : () => _attachTag(tagId: tag.id),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
