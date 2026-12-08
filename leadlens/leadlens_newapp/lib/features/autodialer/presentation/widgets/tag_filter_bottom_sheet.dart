import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_typography.dart';
import '../providers/lead_providers.dart';

/// Tag Filter Bottom Sheet for selecting a tag filter on Leads Management
class TagFilterBottomSheet extends ConsumerStatefulWidget {
  final int? currentSelectedTagId;
  final ValueChanged<int?> onSelectTag;

  const TagFilterBottomSheet({
    super.key,
    required this.currentSelectedTagId,
    required this.onSelectTag,
  });

  static Future<void> show(
    BuildContext context, {
    required int? currentSelectedTagId,
    required ValueChanged<int?> onSelectTag,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => TagFilterBottomSheet(
        currentSelectedTagId: currentSelectedTagId,
        onSelectTag: onSelectTag,
      ),
    );
  }

  @override
  ConsumerState<TagFilterBottomSheet> createState() => _TagFilterBottomSheetState();
}

class _TagFilterBottomSheetState extends ConsumerState<TagFilterBottomSheet> {
  final TextEditingController _searchController = TextEditingController();
  String _search = '';

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final surfaceColor = isDark ? const Color(0xFF101726) : AppColors.lightSurface;
    final borderColor = isDark ? const Color(0xFF1E293B) : AppColors.lightBorder;
    final textPrimary = isDark ? AppColors.darkTextPrimary : AppColors.lightTextPrimary;
    final textSecondary = isDark ? AppColors.darkTextSecondary : AppColors.lightTextSecondary;

    final tagsAsync = ref.watch(leadTagsProvider);

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.75,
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

          // Title & Clear
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Filter by Tag',
                style: AppTypography.h3(color: textPrimary).copyWith(fontWeight: FontWeight.w700),
              ),
              if (widget.currentSelectedTagId != null)
                TextButton(
                  onPressed: () {
                    widget.onSelectTag(null);
                    Navigator.of(context).pop();
                  },
                  child: const Text('Clear Filter', style: TextStyle(color: AppColors.error, fontWeight: FontWeight.w600)),
                ),
            ],
          ),
          const SizedBox(height: 10),

          // Search tags input
          TextField(
            controller: _searchController,
            onChanged: (val) {
              setState(() {
                _search = val.trim().toLowerCase();
              });
            },
            style: TextStyle(color: textPrimary, fontSize: 14),
            decoration: InputDecoration(
              hintText: 'Search tags...',
              hintStyle: TextStyle(color: textSecondary, fontSize: 14),
              prefixIcon: Icon(Icons.search, size: 20, color: textSecondary),
              suffixIcon: _search.isNotEmpty
                  ? IconButton(
                      icon: const Icon(Icons.close, size: 16),
                      onPressed: () {
                        _searchController.clear();
                        setState(() {
                          _search = '';
                        });
                      },
                    )
                  : null,
              filled: true,
              fillColor: isDark ? const Color(0xFF141C2E) : const Color(0xFFF1F5F9),
              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: borderColor),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: borderColor),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: const BorderSide(color: AppColors.brandPrimary),
              ),
            ),
          ),
          const SizedBox(height: 12),

          // Tags list
          Flexible(
            child: tagsAsync.when(
              data: (tags) {
                final filtered = _search.isEmpty
                    ? tags
                    : tags.where((t) => t.name.toLowerCase().contains(_search)).toList();

                if (filtered.isEmpty) {
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 24),
                    child: Center(
                      child: Text(
                        'No matching tags found',
                        style: TextStyle(color: textSecondary, fontSize: 14),
                      ),
                    ),
                  );
                }

                return ListView.separated(
                  shrinkWrap: true,
                  itemCount: filtered.length,
                  separatorBuilder: (context, index) => Divider(height: 1, color: borderColor),
                  itemBuilder: (context, index) {
                    final tag = filtered[index];
                    final isSelected = widget.currentSelectedTagId == tag.id;

                    return Material(
                      color: Colors.transparent,
                      child: ListTile(
                        dense: true,
                        contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        leading: Container(
                          width: 12,
                          height: 12,
                          decoration: BoxDecoration(
                            color: tag.color,
                            shape: BoxShape.circle,
                          ),
                        ),
                        title: Text(
                          tag.name,
                          style: TextStyle(
                            color: textPrimary,
                            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                            fontSize: 15,
                          ),
                        ),
                        trailing: isSelected
                            ? const Icon(Icons.check_circle_rounded, color: AppColors.brandPrimary, size: 20)
                            : null,
                        onTap: () {
                          widget.onSelectTag(tag.id);
                          Navigator.of(context).pop();
                        },
                      ),
                    );
                  },
                );
              },
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(24.0),
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
              error: (err, _) => Padding(
                padding: const EdgeInsets.all(16.0),
                child: Text('Failed to load tags: $err', style: const TextStyle(color: AppColors.error)),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
